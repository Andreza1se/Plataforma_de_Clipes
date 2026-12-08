import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'users'

  async up() {
    const hasRole = await this.schema.hasColumn(this.tableName, 'role')
    if (!hasRole) {
      await this.schema.alterTable(this.tableName, (table) => {
        table.string('role', 20).notNullable().defaultTo('Usuário')
      })
    }
  }

  async down() {
    const hasRole = await this.schema.hasColumn(this.tableName, 'role')
    if (hasRole) await this.schema.alterTable(this.tableName, (table) => table.dropColumn('role'))
  }
}
