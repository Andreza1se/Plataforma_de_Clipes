import User from '#models/user'
import { signupValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'

/**
 * NewAccountController handles user registration.
 * It provides methods for displaying the signup page and creating
 * new user accounts.
 */
export default class NewAccountController {
  private serialize(user: User) {
    return {
      id: String(user.id),
      name: user.fullName || user.email,
      email: user.email,
      role: user.role || 'Usuário',
      joined: user.createdAt.toFormat('dd LLL yyyy'),
    }
  }
  /**
   * Display the signup page
   */
  async create({ view }: HttpContext) {
    return view.render('pages/auth/signup')
  }

  /**
   * Create a new user account and authenticate the user
   */
  async store({ request, response, auth }: HttpContext) {
    const { fullName, email, password } = await request.validateUsing(signupValidator)
    const user = await User.create({ fullName, email, password, role: 'Usuário' })

    await auth.use('web').login(user)
    response.redirect().toRoute('dashboard')
  }

  async apiStore({ request, response, auth }: HttpContext) {
    const { fullName, email, password } = await request.validateUsing(signupValidator)
    const user = await User.create({ fullName, email, password, role: 'Usuário' })
    await auth.use('web').login(user)
    return response.created(this.serialize(user))
  }
}
