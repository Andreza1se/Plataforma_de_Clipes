import User from '#models/user'
import { profileUpdateValidator } from '#validators/profile'
import type { HttpContext } from '@adonisjs/core/http'

function serialize(user: User) {
  return {
    id: String(user.id),
    name: user.fullName || user.email,
    email: user.email,
    role: user.role || 'Usuário',
    joined: user.createdAt.toFormat('dd LLL yyyy'),
  }
}

export default class ProfileController {
  async me({ auth, response }: HttpContext) {
    return response.json(serialize(auth.user!))
  }

  async update({ auth, request, response }: HttpContext) {
    const payload = await request.validateUsing(profileUpdateValidator)
    const user = auth.user!
    const duplicate = await User.query()
      .where('email', payload.email)
      .whereNot('id', user.id)
      .first()
    if (duplicate) return response.conflict({ message: 'Este e-mail já está em uso.' })
    user.fullName = payload.fullName
    user.email = payload.email
    await user.save()
    return response.json(serialize(user))
  }
}
