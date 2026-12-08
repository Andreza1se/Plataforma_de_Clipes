/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import { middleware } from '#start/kernel'
import { controllers } from '#generated/controllers'
import ClipsController from '#controllers/clips_controller'
import ProfileController from '#controllers/profile_controller'
import AdminController from '#controllers/admin_controller'
import CommunitiesController from '#controllers/communities_controller'
import app from '@adonisjs/core/services/app'
import router from '@adonisjs/core/services/router'
import { readFile } from 'node:fs/promises'

const clips = new ClipsController()
const profile = new ProfileController()
const admin = new AdminController()
const communitiesApi = new CommunitiesController()

router
  .get('/', async ({ response }) => {
    response.type('html')
    return response.send(await readFile(app.makePath('../index.html')))
  })
  .as('home')

router.get('/style.css', async ({ response }) => {
  response.type('css')
  return response.send(await readFile(app.makePath('../style.css')))
})

router.get('/app.js', async ({ response }) => {
  response.type('js')
  return response.send(await readFile(app.makePath('../app.js')))
})

router.get('/api/csrf', ({ request, response }) => response.json({ token: request.csrfToken }))
router.get('/api/clips', (ctx) => clips.index(ctx))
router.get('/api/communities', (ctx) => communitiesApi.index(ctx))
router.get('/api/communities/:slug', (ctx) => communitiesApi.show(ctx))
router
  .group(() => {
    router.get('/api/me', (ctx) => profile.me(ctx))
    router.patch('/api/me', (ctx) => profile.update(ctx))
    router.post('/api/clips', (ctx) => clips.store(ctx))
    router.delete('/api/clips/:id', (ctx) => clips.destroy(ctx))
    router.post('/api/communities', (ctx) => communitiesApi.store(ctx))
    router.post('/api/communities/:slug/join', (ctx) => communitiesApi.join(ctx))
    router.delete('/api/communities/:slug/members/me', (ctx) => communitiesApi.leave(ctx))
    router.post('/api/communities/:slug/members', (ctx) => communitiesApi.addMember(ctx))
    router.delete('/api/communities/:slug', (ctx) => communitiesApi.destroy(ctx))
    router.post('/api/auth/logout', [controllers.Session, 'apiDestroy'])
  })
  .use(middleware.apiAuth())

router
  .group(() => {
    router.get('/api/admin/users', (ctx) => admin.users(ctx))
    router.patch('/api/clips/:id', (ctx) => clips.update(ctx))
  })
  .use(middleware.admin())
router.get('/media/:filename', (ctx) => clips.media(ctx))
router.get('/assets/videos/:category/:filename', (ctx) => clips.assetMedia(ctx))

router
  .group(() => {
    router.get('signup', [controllers.NewAccount, 'create'])
    router.post('signup', [controllers.NewAccount, 'store'])

    router.get('login', [controllers.Session, 'create'])
    router.post('login', [controllers.Session, 'store'])
  })
  .use(middleware.guest())

router.post('/api/auth/register', [controllers.NewAccount, 'apiStore'])
router.post('/api/auth/login', [controllers.Session, 'apiStore'])

router
  .group(() => {
    router.on('/dashboard').render('pages/dashboard').as('dashboard')
    router.post('logout', [controllers.Session, 'destroy'])
  })
  .use(middleware.auth())
