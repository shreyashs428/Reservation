/*
  Sample photos used by the house tour and the Nearby page.

  Every photo is from Unsplash and free to use under the Unsplash License
  (https://unsplash.com/license): no payment or permission needed, commercial use allowed.
  None of them show the real farmhouse; the pages say so. The same list is in
  frontend/PHOTO_CREDITS.md. Images load from Unsplash's CDN, which Unsplash allows.
*/

const cdn = (id, w = 1600) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`

function photo(id, author, page) {
  return { id, author, page, src: cdn(id), srcSmall: cdn(id, 800), thumb: cdn(id, 320), license: 'Unsplash License' }
}

export const PHOTOS = {
  exterior: photo('1767832340276-d59223a88d3c', 'Vikram Singh', 'https://unsplash.com/photos/a-charming-house-with-a-porch-and-yard-B6r1djFQnUY'),
  door: photo('1778500124642-d8826e980f5b', 'Vidit Goswami', 'https://unsplash.com/photos/an-ornate-wooden-door-with-scalloped-archway-fV3NOAg2KbI'),
  verandah: photo('1560184897-ae75f418493e', 'Francesca Tosolini', 'https://unsplash.com/photos/blue-porch-with-wicker-furniture-XcVm8mn7NUM'),
  living: photo('1787390629829-abb32b3025c5', 'SHHOONYA The Design Studio', 'https://unsplash.com/photos/living-room-with-beige-sofas-15cXFq_G5IU'),
  dining: photo('1770988962875-1a9f50e56eb6', 'Clay Banks', 'https://unsplash.com/photos/a-rustic-dining-room-with-wooden-table-and-chairs-_dCLu7HsWek'),
  kitchen: photo('1754415266974-404a215e6c62', 'Clay Banks', 'https://unsplash.com/photos/a-rustic-kitchen-has-a-wooden-cabinet-JbLev8Y0xUQ'),
  bedroom: photo('1491136989822-4adfd9c9136d', 'Bekah Russom', 'https://unsplash.com/photos/gbS_fhrFo10'),
  bathroom: photo('1580900512895-21d212a0ac13', 'Piyush Makwana', 'https://unsplash.com/photos/white-ceramic-sink-beside-brown-wooden-framed-mirror-Gu9z3125XRY'),
  nook: photo('1737560878355-408cc8a8a83f', 'Mustafa Fatemi', 'https://unsplash.com/photos/a-large-room-with-a-large-window-and-a-bench-quTczXfrUAY'),
  sunset: photo('1684302224743-158fd582022f', 'Urmin Vegad', 'https://unsplash.com/photos/the-sun-is-setting-behind-some-grass-qJe1KyVnDbU'),
  // Nearby page banners (Ahmedabad and Gujarat)
  bridge: photo('1713260443292-ec016608ca42', 'Mayuri Suvagiya', 'https://unsplash.com/photos/a-bridge-that-has-a-bunch-of-flags-on-it-im4vIkcR4fw'),
  arch: photo('1658859868445-11786a4999bb', 'Pandav Tank', 'https://unsplash.com/photos/a-large-arched-doorway-with-a-window-QhheSNIe88s'),
  pillars: photo('1712988377668-2bceb8aa0672', 'Pranav Panchal', 'https://unsplash.com/photos/an-old-building-with-a-bunch-of-stone-pillars-XY3OL6TUl_s'),
  walkway: photo('1704730827544-ad473ecae95d', 'Mrugesh Shah', 'https://unsplash.com/photos/a-walkway-that-has-a-large-orange-structure-on-top-of-it-LP-iUrOi5T0'),
  street: photo('1632671794713-6167b013168c', 'Harshil Patel', 'https://unsplash.com/photos/a-group-of-people-riding-motorcycles-down-a-street-RykRueh1jOo'),
  stairs: photo('1694843533071-47e7315f3691', 'Kalpit Visavadiya', 'https://unsplash.com/photos/an-old-building-with-a-staircase-leading-up-to-it-MSTyxuRzC0M'),
  star: photo('1776663534202-94059f7531fc', 'Ayush Bhoyar', 'https://unsplash.com/photos/ancient-stone-architecture-viewed-through-a-star-shaped-opening-kRJHTaBps4g'),
}

/** Banner photo per Nearby category. */
export const CATEGORY_PHOTOS = {
  heritage: PHOTOS.arch,
  spiritual: PHOTOS.pillars,
  family: PHOTOS.walkway,
  food: PHOTOS.street,
  daytrip: PHOTOS.stairs,
  nature: PHOTOS.sunset,
}
