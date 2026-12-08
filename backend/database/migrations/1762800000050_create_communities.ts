import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'communities'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table.string('slug', 80).notNullable().unique()
      table.string('name', 100).notNullable()
      table.string('category', 80).notNullable()
      table.string('description', 300).notNullable()
      table.string('icon', 16).notNullable().defaultTo('🎞️')
      table.string('color', 40).notNullable().defaultTo('fandom-blue')
      table.integer('owner_id').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
