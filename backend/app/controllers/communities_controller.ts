import Community from '#models/community'
import CommunityMember from '#models/community_member'
import User from '#models/user'
import vine from '@vinejs/vine'
import type { HttpContext } from '@adonisjs/core/http'

const communityValidator = vine.compile(
  vine.object({
    name: vine.string().trim().minLength(2).maxLength(100),
    category: vine.string().trim().minLength(2).maxLength(80),
    description: vine.string().trim().minLength(10).maxLength(300),
    icon: vine.string().trim().maxLength(16).optional(),
    color: vine.string().trim().maxLength(40).optional(),
  })
)

const memberValidator = vine.compile(
  vine.object({
    email: vine.string().trim().email().maxLength(254),
  })
)

const colors = [
  'fandom-green',
  'fandom-violet',
  'fandom-coral',
  'fandom-pink',
  'fandom-blue',
  'fandom-yellow',
]

function slugify(value: string) {
  return (
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 68) || 'comunidade'
  )
}

async function uniqueSlug(name: string) {
  const base = slugify(name)
  let slug = base
  let suffix = 2
  while (await Community.findBy('slug', slug)) {
    slug = `${base}-${suffix++}`.slice(0, 80)
  }
  return slug
}

async function memberCount(communityId: number) {
  const result = await CommunityMember.query().where('communityId', communityId).count('* as total')
  return Number(result[0]?.$extras.total || 0)
}

async function isMember(communityId: number, userId?: number) {
  if (!userId) return false
  return Boolean(await CommunityMember.query().where({ communityId, userId }).first())
}

async function serialize(community: Community, userId?: number) {
  return {
    id: community.slug,
    slug: community.slug,
    name: community.name,
    category: community.category,
    description: community.description,
    icon: community.icon,
    color: community.color,
    members: await memberCount(community.id),
    joined: await isMember(community.id, userId),
    ownerId: community.ownerId ? String(community.ownerId) : null,
    canDelete: Boolean(userId && community.ownerId === userId),
    isDefault: community.ownerId === null,
  }
}

export default class CommunitiesController {
  async index({ auth, response }: HttpContext) {
    const communities = await Community.query().orderBy('createdAt', 'asc')
    const userId = auth.user?.id
    return response.json(
      await Promise.all(communities.map((community) => serialize(community, userId)))
    )
  }

  async show({ auth, params, response }: HttpContext) {
    const community = await Community.findBy('slug', params.slug)
    if (!community) return response.notFound({ message: 'Comunidade não encontrada.' })

    const memberships = await CommunityMember.query()
      .where('communityId', community.id)
      .orderBy('createdAt', 'asc')
    const users = await Promise.all(
      memberships.map(async (membership) => {
        const user = await User.find(membership.userId)
        return user
          ? {
              id: String(user.id),
              name: user.fullName || user.email,
              email: user.email,
              role: membership.role,
            }
          : null
      })
    )
    return response.json({
      ...(await serialize(community, auth.user?.id)),
      membersList: users.filter(Boolean),
    })
  }

  async store({ auth, request, response }: HttpContext) {
    const payload = await request.validateUsing(communityValidator)
    const community = await Community.create({
      ...payload,
      slug: await uniqueSlug(payload.name),
      icon: payload.icon || '🎞️',
      color: payload.color || colors[Math.floor(Math.random() * colors.length)],
      ownerId: auth.user!.id,
    })
    await CommunityMember.create({ communityId: community.id, userId: auth.user!.id, role: 'Dono' })
    return response.created(await serialize(community, auth.user!.id))
  }

  async join({ auth, params, response }: HttpContext) {
    const community = await Community.findBy('slug', params.slug)
    if (!community) return response.notFound({ message: 'Comunidade não encontrada.' })
    const existing = await CommunityMember.query()
      .where({ communityId: community.id, userId: auth.user!.id })
      .first()
    if (!existing)
      await CommunityMember.create({
        communityId: community.id,
        userId: auth.user!.id,
        role: 'Membro',
      })
    return response.json(await serialize(community, auth.user!.id))
  }

  async leave({ auth, params, response }: HttpContext) {
    const community = await Community.findBy('slug', params.slug)
    if (!community) return response.notFound({ message: 'Comunidade não encontrada.' })
    if (community.ownerId === auth.user!.id)
      return response.badRequest({ message: 'O dono precisa excluir a comunidade para sair dela.' })
    await CommunityMember.query()
      .where({ communityId: community.id, userId: auth.user!.id })
      .delete()
    return response.json(await serialize(community, auth.user!.id))
  }

  async addMember({ auth, params, request, response }: HttpContext) {
    const payload = await request.validateUsing(memberValidator)
    const community = await Community.findBy('slug', params.slug)
    if (!community) return response.notFound({ message: 'Comunidade não encontrada.' })
    if (community.ownerId !== auth.user!.id)
      return response.forbidden({ message: 'Somente o dono pode adicionar pessoas.' })
    const user = await User.findBy('email', payload.email.toLowerCase())
    if (!user) return response.notFound({ message: 'Nenhuma conta encontrada com esse e-mail.' })
    const existing = await CommunityMember.query()
      .where({ communityId: community.id, userId: user.id })
      .first()
    if (!existing)
      await CommunityMember.create({ communityId: community.id, userId: user.id, role: 'Membro' })
    return response.json(await serialize(community, auth.user!.id))
  }

  async destroy({ auth, params, response }: HttpContext) {
    const community = await Community.findBy('slug', params.slug)
    if (!community) return response.notFound({ message: 'Comunidade não encontrada.' })
    if (community.ownerId !== auth.user!.id)
      return response.forbidden({ message: 'Somente o dono pode excluir esta comunidade.' })
    await CommunityMember.query().where('communityId', community.id).delete()
    await community.delete()
    return response.noContent()
  }
}
