import User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'

export default class AdminController {
  async users({ response }: HttpContext) {
    const users = await User.query().orderBy('createdAt', 'desc')
    return response.json(
      users.map((user) => ({
        id: String(user.id),
        name: user.fullName || user.email,
        email: user.email,
        role: user.role || 'Usuário',
        joined: user.createdAt.toFormat('dd LLL yyyy'),
      }))
    )
  }
}
