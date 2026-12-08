import factory from '@adonisjs/lucid/factories'
import Clip from '#models/clip'

export const ClipFactory = factory
  .define(Clip, async ({ faker }) => ({
    title: faker.lorem.sentence({ min: 4, max: 8 }),
    description: faker.lorem.sentences(2),
    category: 'Futebol',
    community: 'neymar',
    music: 'Som original',
    musicId: 'original-audio',
    creator: faker.person.fullName(),
    userId: '1',
    duration: '0:30',
    videoStart: 0,
    videoEnd: 30,
    audioStart: 0,
    audioEnd: 30,
    art: '⚽',
    theme: 'thumb-field',
    status: 'Publicado',
    mediaFilename: null,
    mediaType: null,
    audioFilename: null,
    audioType: null,
    tiktokUrl: null,
    views: 0,
    likes: 0,
  }))
  .build()
