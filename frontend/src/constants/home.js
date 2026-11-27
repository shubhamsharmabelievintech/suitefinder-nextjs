// Fixed content of the homepage: it is written directly in the theme's home.php (not editable in WordPress).
const UPLOADS = "https://www.suitefinder.net/wp-content/uploads";
const HOME_IMAGES = "https://www.suitefinder.net/wp-content/themes/suitefinder/images/homepage";

export const SERVICES = [
  { name: "Hair", image: `${UPLOADS}/2023/03/397A2437-2.jpg`, alt: "Hair" },
  { name: "Braids", image: `${UPLOADS}/2022/08/ancestral-strands.jpg`, alt: "phenix salon suites littleton" },
  { name: "Barber", image: `${UPLOADS}/2022/08/haircut-1-scaled.jpg`, alt: "Barber" },
  { name: "Eyebrows", image: `${UPLOADS}/2022/08/eyebrows-bg.jpg`, alt: "my salon suite thornton" },
  { name: "Makeup", image: `${UPLOADS}/2022/08/makeup-bg-scaled.jpg`, alt: "my salon suite aurora" },
  { name: "Lashes", image: `${UPLOADS}/2022/08/eyebrows-1-scaled.jpg`, alt: "salons by jc gambrills" },
  { name: "Massage", image: `${UPLOADS}/2022/08/massage-bg-1-scaled.jpg`, alt: "salons by jc minnetonka" },
  { name: "Microblading", image: `${UPLOADS}/2022/08/microblading-bg.jpg`, alt: "Permanent Makeup For Eyebrows." },
];

export const REASONS = [
  { image: `${HOME_IMAGES}/lounge.png`, alt: "the beauty lounge costa mesa", text: "Easily search and compare all the salon suites available near you on one site." },
  { image: `${HOME_IMAGES}/hairstyle.png`, alt: "Hairstyle", text: "Chat with owners and request tours at multiple locations at once." },
  { image: `${HOME_IMAGES}/barber-chair.png`, alt: "Barber Chair", text: "Lease your suite with confidence, knowing you picked the best location for you." },
  { image: `${HOME_IMAGES}/beauty-salon.png`, alt: "Beauty Salon", text: "Get independent answers to all your questions about the process with SuiteFinder Guides." },
];

export const TESTIMONIALS = [
  {
    name: "Rochelle M./Atlanta",
    photo: `${UPLOADS}/2022/12/Review-Rochelle.jpg`,
    text: "SuiteFinder made it fast and easy for me to find my next suite. I am absolutely in love with my suite and so are my clients! I am happy I was able to find a space that feels like home to grow my business here.",
  },
  {
    name: "Bryan C./Austin, TX",
    photo: `${UPLOADS}/2024/01/Review-Bryan-scaled-1.jpg`,
    text: "The salon I worked at closed earlier this year. I was determined to find a place for my clients. I was nervous about getting my own salon suite, but with SuiteFinder I looked at a bunch of suites in my area. I needed something that felt like home and something easy for my clients to get to. I found my new salon suite and immediately knew that it was going to be my new home. The biggest plus is my clients love the space and the vibe of the location. It’s a win win!",
  },
  {
    name: "Monique B./San Diego",
    photo: `${UPLOADS}/2022/12/Review-Monique-scaled-1.jpg`,
    text: "I wanted to rent a salon suite but didn't know how to start my search. SuiteFinder gave me the confidence that I had everything I needed to make an informed decision. I would recommend SuiteFinder to anyone in the market for a salon suite",
  },
];
