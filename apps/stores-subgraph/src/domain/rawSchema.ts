import { z } from 'zod'
import { LOCATION_TYPES, PARKING_TYPES, PICK_UP_TYPES } from './types.js'

const rawDayOpeningHoursSchema = z.object({
  opensAt: z.string().optional(),
  closesAt: z.string().optional(),
})

const rawCommerceChannelSchema = z.object({
  available: z.boolean(),
  availability: z
    .object({
      startsOn: z.string().optional(),
      endsOn: z.string().optional(),
    })
    .optional(),
})

export const rawStoreSchema = z.object({
  storeId: z.string().min(1),
  name: z.string().min(1),
  complexNumber: z.number().int(),
  websiteURL: z
    .string()
    .url()
    .refine((value) => {
      const { protocol } = new URL(value)
      return protocol === 'https:' || protocol === 'http:'
    }, 'websiteURL must use http or https protocol')
    .optional(),
  facilities: z.object({
    cookingStudio: z.boolean(),
    dryCleaning: z.boolean(),
    flowers: z.boolean(),
    kitchen: z.boolean(),
    liquorService: z.boolean(),
    locationType: z.enum(LOCATION_TYPES),
    parking: z.enum(PARKING_TYPES),
    pharmacy: z.boolean(),
    photoService: z.boolean(),
    pickUpType: z.enum(PICK_UP_TYPES),
    postOffice: z.boolean(),
    selfCheckout: z.boolean(),
    selfScan: z.boolean(),
    wifi: z.boolean(),
  }),
  commerce: z.object({
    inStore: rawCommerceChannelSchema,
    homeDelivery: rawCommerceChannelSchema,
    collection: rawCommerceChannelSchema,
  }),
  location: z.object({
    latitude: z.number(),
    longitude: z.number(),
    address: z.object({
      street: z.string(),
      houseNumber: z.string().optional(),
      postalCode: z.string(),
      city: z.string(),
      state: z.string().optional(),
      countryCode: z.string(),
    }),
  }),
  openingHours: z.object({
    monday: rawDayOpeningHoursSchema.optional(),
    tuesday: rawDayOpeningHoursSchema.optional(),
    wednesday: rawDayOpeningHoursSchema.optional(),
    thursday: rawDayOpeningHoursSchema.optional(),
    friday: rawDayOpeningHoursSchema.optional(),
    saturday: rawDayOpeningHoursSchema.optional(),
    sunday: rawDayOpeningHoursSchema.optional(),
  }),
})

export const rawStoreDatasetSchema = z.object({
  stores: z.array(rawStoreSchema),
})

export type RawStore = z.infer<typeof rawStoreSchema>
export type RawStoreDataset = z.infer<typeof rawStoreDatasetSchema>
