import { PHOTOS } from './photos'

/* Rooms in walking order. `plan` places each room on the little floor plan (a 100 x 70 grid). */
export const TOUR_ROOMS = [
  { id: 'arrive', photo: PHOTOS.exterior, plan: [36, 58, 28, 10] },
  { id: 'door', photo: PHOTOS.door, plan: [44, 48, 12, 8] },
  { id: 'verandah', photo: PHOTOS.verandah, plan: [8, 40, 84, 8] },
  { id: 'living', photo: PHOTOS.living, plan: [30, 14, 40, 26] },
  { id: 'dining', photo: PHOTOS.dining, plan: [70, 14, 22, 14] },
  { id: 'kitchen', photo: PHOTOS.kitchen, plan: [70, 28, 22, 12] },
  { id: 'bedroom', photo: PHOTOS.bedroom, plan: [8, 4, 22, 22] },
  { id: 'bathroom', photo: PHOTOS.bathroom, plan: [8, 26, 22, 14] },
  { id: 'nook', photo: PHOTOS.nook, plan: [30, 4, 40, 10] },
  { id: 'garden', photo: PHOTOS.sunset, plan: [70, 4, 22, 10] },
]

/** How many stops the house tour has, for the home page's stat strip. */
export const TOUR_STOP_COUNT = TOUR_ROOMS.length
