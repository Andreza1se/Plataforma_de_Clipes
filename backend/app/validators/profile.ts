import vine from '@vinejs/vine'

export const profileUpdateValidator = vine.create({
  fullName: vine.string().trim().minLength(2).maxLength(80),
  email: vine.string().trim().email().maxLength(254),
})
