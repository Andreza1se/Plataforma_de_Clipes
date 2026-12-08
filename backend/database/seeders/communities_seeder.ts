import Community from '#models/community'
import { BaseSeeder } from '@adonisjs/lucid/seeders'

const communities = [
  {
    slug: 'neymar',
    name: 'Brasileirão Insane Moments',
    category: 'Futebol',
    description: 'Lances, edits e momentos inesquecíveis do futebol brasileiro.',
    icon: '⚽',
    color: 'fandom-green',
  },
  {
    slug: 'army',
    name: 'ARMY Forever Jungkook Postagem',
    category: 'K-pop',
    description: 'Edits, cenas favoritas e novidades para quem ama K-pop.',
    icon: '💜',
    color: 'fandom-violet',
  },
  {
    slug: 'doramas',
    name: 'Dorameiros',
    category: 'Doramas',
    description: 'Cenas, personagens e momentos marcantes dos seus doramas.',
    icon: '🎞️',
    color: 'fandom-coral',
  },
  {
    slug: 'anime',
    name: 'Anime edits',
    category: 'Anime',
    description: 'Compartilhe edits e cenas dos seus animes favoritos.',
    icon: '🌸',
    color: 'fandom-pink',
  },
  {
    slug: 'cinema',
    name: 'Cena & série',
    category: 'Séries',
    description: 'Filmes, séries e cenas que merecem ser lembradas.',
    icon: '🎬',
    color: 'fandom-blue',
  },
  {
    slug: 'memes',
    name: 'Laje dos Memes',
    category: 'Memes',
    description: 'Memes, cortes e os edits mais engraçados da comunidade.',
    icon: '😂',
    color: 'fandom-yellow',
  },
]

export default class CommunitiesSeeder extends BaseSeeder {
  static environment = ['development', 'test']

  async run() {
    for (const data of communities) {
      const community = await Community.findBy('slug', data.slug)
      if (community) {
        community.merge(data)
        await community.save()
      } else {
        await Community.create(data)
      }
    }
  }
}
