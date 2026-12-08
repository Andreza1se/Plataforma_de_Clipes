import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import Clip from '#models/clip'
import { UserFactory } from '#database/factories/user_factory'
import { ClipFactory } from '#database/factories/clip_factory'

test.group('API de clipes e autenticação', (group) => {
  group.each.setup(async () => {
    const cleanup = await testUtils.db().truncate()
    return cleanup
  })

  test('cadastra uma conta', async ({ client, assert }) => {
    const response = await client
      .post('/api/auth/register')
      .withCsrfToken()
      .json({
        fullName: 'Pessoa Teste',
        email: `teste-${Date.now()}@fanclips.app`,
        password: 'password123',
        passwordConfirmation: 'password123',
      })

    response.assertStatus(201)
    assert.exists(response.body().id)
    assert.equal(response.body().role, 'Usuário')
  })

  test('faz login com credenciais válidas', async ({ client, assert }) => {
    const user = await UserFactory.merge({ email: `login-${Date.now()}@fanclips.app` }).create()
    const response = await client.post('/api/auth/login').withCsrfToken().json({
      email: user.email,
      password: 'password123',
    })

    response.assertStatus(200)
    assert.equal(response.body().email, user.email)
  })

  test('atualiza o perfil da conta autenticada', async ({ client, assert }) => {
    const user = await UserFactory.merge({ email: `profile-${Date.now()}@fanclips.app` }).create()
    const response = await client
      .patch('/api/me')
      .loginAs(user)
      .withCsrfToken()
      .accept('json')
      .json({ fullName: 'Nome Atualizado', email: `perfil-${Date.now()}@fanclips.app` })

    response.assertStatus(200)
    assert.equal(response.body().name, 'Nome Atualizado')
    assert.match(response.body().email, /^perfil-/)
  })

  test('rejeita upload com dados inválidos', async ({ client }) => {
    const user = await UserFactory.merge({ email: `upload-${Date.now()}@fanclips.app` }).create()
    const response = await client
      .post('/api/clips')
      .loginAs(user)
      .withCsrfToken()
      .accept('json')
      .json({ title: 'x' })
    response.assertStatus(422)
  })

  test('rejeita upload com extensão de vídeo inválida', async ({ client }) => {
    const user = await UserFactory.merge({
      email: `upload-file-${Date.now()}@fanclips.app`,
    }).create()
    const response = await client
      .post('/api/clips')
      .loginAs(user)
      .withCsrfToken()
      .accept('json')
      .fields({
        title: 'Vídeo inválido',
        description: 'Este arquivo não deve ser aceito pelo servidor.',
        community: 'neymar',
        category: 'Futebol',
      })
      .file('video', Buffer.from('não é um vídeo'), {
        filename: 'clip.txt',
        contentType: 'text/plain',
      })

    response.assertStatus(400)
  })

  test('bloqueia aprovação de clipe para usuário comum', async ({ client }) => {
    const user = await UserFactory.merge({ email: `approve-${Date.now()}@fanclips.app` }).create()
    const clip = await ClipFactory.merge({ userId: String(user.id), status: 'Pendente' }).create()
    const response = await client
      .patch(`/api/clips/${clip.id}`)
      .loginAs(user)
      .withCsrfToken()
      .accept('json')
      .json({ status: 'Publicado' })

    response.assertStatus(403)
  })

  test('lista clipes com paginação', async ({ client, assert }) => {
    await ClipFactory.merge({ userId: '1' }).createMany(2)
    const response = await client.get('/api/clips?page=1&perPage=1')
    response.assertStatus(200)
    assert.lengthOf(response.body().data, 1)
    assert.equal(response.body().meta.perPage, 1)
    const secondPage = await client.get('/api/clips?page=2&perPage=1')
    secondPage.assertStatus(200)
    assert.equal(secondPage.body().meta.currentPage, 2)
    assert.notEqual(secondPage.body().data[0].id, response.body().data[0].id)
  })

  test('remove o próprio clipe autenticado', async ({ client, assert }) => {
    const user = await UserFactory.merge({ email: `delete-${Date.now()}@fanclips.app` }).create()
    const clip = await ClipFactory.merge({ userId: String(user.id) }).create()
    const response = await client
      .delete(`/api/clips/${clip.id}`)
      .loginAs(user)
      .withCsrfToken()
      .accept('json')
    response.assertStatus(204)
    assert.isNull(await Clip.find(clip.id))
  })
})
