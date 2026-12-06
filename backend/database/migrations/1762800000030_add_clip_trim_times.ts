import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'clips'

  async up() {
    const hasVideoStart = await this.schema.hasColumn(this.tableName, 'video_start')
    const hasVideoEnd = await this.schema.hasColumn(this.tableName, 'video_end')
    const hasAudioStart = await this.schema.hasColumn(this.tableName, 'audio_start')
    const hasAudioEnd = await this.schema.hasColumn(this.tableName, 'audio_end')

    if (!hasVideoStart || !hasVideoEnd || !hasAudioStart || !hasAudioEnd) {
      this.schema.alterTable(this.tableName, (table) => {
        if (!hasVideoStart) table.float('video_start').notNullable().defaultTo(0)
        if (!hasVideoEnd) table.float('video_end').notNullable().defaultTo(0)
        if (!hasAudioStart) table.float('audio_start').notNullable().defaultTo(0)
        if (!hasAudioEnd) table.float('audio_end').notNullable().defaultTo(0)
      })
    }
  }

  async down() {}
}
