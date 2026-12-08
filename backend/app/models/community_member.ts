import { BaseModel, column } from '@adonisjs/lucid/orm'
import { DateTime } from 'luxon'

export default class CommunityMember extends BaseModel {
  static table = 'community_members'

  @column({ isPrimary: true })
  declare id: number

  @column()
  declare communityId: number

  @column()
  declare userId: number

  @column()
  declare role: string

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime
}
