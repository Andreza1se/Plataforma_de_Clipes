import User from '#models/user'
import { BaseSeeder } from '@adonisjs/lucid/seeders'

export default class UsersSeeder extends BaseSeeder {
  static environment = ['development', 'test']

  async run() {
    const users = [
      { fullName: 'Ana Costa', email: 'ana@fanclips.app', password: 'demo1234', role: 'Usuário' },
      {
        fullName: 'Rafael Lima',
        email: 'rafael@fanclips.app',
        password: 'demo1234',
        role: 'Usuário',
      },
      {
        fullName: 'Marina Alves',
        email: 'marina@fanclips.app',
        password: 'demo1234',
        role: 'Usuário',
      },
      { fullName: 'Caio Admin', email: 'admin@fanclips.app', password: 'admin1234', role: 'Admin' },
    ]
    for (const data of users) {
      const user = await User.findBy('email', data.email)
      if (user) {
        user.merge({ fullName: data.fullName, role: data.role })
        await user.save()
      } else await User.create(data)
    }
  }
}
