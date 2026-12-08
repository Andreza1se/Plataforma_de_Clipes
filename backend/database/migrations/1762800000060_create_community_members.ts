import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'community_members'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table.integer('community_id').notNullable()
      table.integer('user_id').notNullable()
      table.string('role', 20).notNullable().defaultTo('Membro')
      table.timestamp('created_at').notNullable()
      table.unique(['community_id', 'user_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
