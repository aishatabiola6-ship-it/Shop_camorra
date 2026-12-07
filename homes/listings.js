/* Shortlet apartments: edit, add or remove them here.
   price:  the usual price per night (Sunday to Thursday).
   imgs:   photo files in img/, cover photo first. Leave the list empty and the page draws an illustration instead.
   agent:  the id of a host in AGENTS below; booking requests go to their WhatsApp.

   shortlet: {...} sets the custom prices and rules. For each night the page uses, in this order:
     a price in dates, then a season that covers that night, then the weekend price (Friday and Saturday nights), then price.
   Dates are "YYYY-MM-DD". A booked range is [first night, checkout day]:
     ["2026-12-20","2026-12-23"] blocks the nights of the 20th, 21st and 22nd. */
const DETTY = {name:"Detty December", from:"2026-12-15", to:"2027-01-05"};
const photos = (folder, n) => Array.from({length: n}, (_, i) => `${folder}/${String(i + 1).padStart(2, "0")}.jpg`);

const LISTINGS = [
  {id:"lekki-chandelier-1bed", deal:"shortlet", type:"Apartment", title:"Chandelier 1-bedroom",
   area:"Lekki Phase 1", city:"Lagos", price:120000, beds:1, baths:1, toilets:2, size:85, parking:1,
   featured:true, imgs:photos("apt1", 8), agent:"tola",
   features:["24/7 power","Fast Wi-Fi","Smart TV in lounge and bedroom","Work desk","Air conditioning","Dressing table","Security"],
   desc:"A bright, elegant apartment with a crystal chandelier, a curved cream sofa and a glossy wood TV wall. The bedroom has a velvet bed, a full-length mirror and its own TV. There's a proper desk for work trips.",
   shortlet:{
     weekend:140000,
     seasons:[{...DETTY, price:200000, minNights:3}],
     dates:{"2026-12-24":250000, "2026-12-25":250000, "2026-12-31":350000},
     minNights:1, discounts:[{nights:7, pct:10}, {nights:28, pct:25}],
     cleaning:20000, caution:150000, maxGuests:2, includedGuests:2, extraGuest:0,
     checkIn:"2:00 pm", checkOut:"12:00 noon",
     rules:["No parties or events","No smoking indoors","Valid ID required at check-in","Caution deposit refunded within 48 hours of checkout"],
     booked:[["2026-12-19","2026-12-22"],["2027-01-02","2027-01-04"]]
   }},
  {id:"yaba-cosy-1bed", deal:"shortlet", type:"Apartment", title:"Cosy 1-bedroom with laundry",
   area:"Yaba", city:"Lagos", price:75000, beds:1, baths:1, toilets:1, size:55, parking:1,
   imgs:photos("apt2", 6), agent:"tola",
   features:["24/7 power","Fast Wi-Fi","Netflix & DStv","Washing machine","Oven & microwave","Rain shower","Air conditioning"],
   desc:"A compact, well-finished apartment with a lit TV wall, a ring chandelier and an open kitchen with an oven, microwave and washing machine. The bedroom has a mustard statement bed and its own TV. Great value for longer stays.",
   shortlet:{
     weekend:90000,
     seasons:[{...DETTY, price:120000, minNights:2}],
     dates:{"2026-12-31":180000},
     minNights:1, discounts:[{nights:7, pct:10}, {nights:28, pct:25}],
     cleaning:10000, caution:70000, maxGuests:2, includedGuests:2, extraGuest:0,
     checkIn:"2:00 pm", checkOut:"12:00 noon",
     rules:["No parties","No smoking indoors","Valid ID required at check-in"],
     booked:[["2026-12-11","2026-12-14"]]
   }},
  {id:"ikoyi-velvet-1bed", deal:"shortlet", type:"Apartment", title:"Green velvet 1-bedroom",
   area:"Ikoyi", city:"Lagos", price:150000, beds:1, baths:1, toilets:2, size:90, parking:1,
   featured:true, imgs:photos("apt3", 6), agent:"tola",
   features:["24/7 power","Fast Wi-Fi","Breakfast bar","Mirrored ceiling","Smart TV","Water heater","Security"],
   desc:"Our most photographed apartment: a deep green curved sofa, warm wood-slat walls and a marble kitchen with a lit breakfast bar. The bedroom pairs a burgundy velvet bed with arched wall panels and a mirrored ceiling.",
   shortlet:{
     weekend:180000,
     seasons:[{...DETTY, price:250000, minNights:3}],
     dates:{"2026-12-31":400000},
     minNights:2, discounts:[{nights:7, pct:10}, {nights:28, pct:20}],
     cleaning:20000, caution:150000, maxGuests:2, includedGuests:2, extraGuest:0,
     checkIn:"2:00 pm", checkOut:"12:00 noon",
     rules:["No parties or events","No smoking indoors","Valid ID required at check-in"],
     booked:[["2026-12-22","2026-12-27"]]
   }},
  {id:"wuse2-2bed-workspace", deal:"shortlet", type:"Apartment", title:"Modern 2-bedroom with workspace",
   area:"Wuse 2", city:"Abuja", price:180000, beds:2, baths:2, toilets:3, size:130, parking:1,
   featured:true, imgs:photos("apt4", 7), agent:"zainab",
   features:["24/7 power","Fast Wi-Fi","Dining & work table","Washing machine","Track lighting","Rain shower","Security"],
   desc:"A calm, modern apartment with light wood floors, a grey sofa and a sculpted teal armchair. A round dining table by the wavy mirror doubles as a workspace. Two soft-lit bedrooms make it ideal for colleagues or a couple with a child.",
   shortlet:{
     weekend:210000,
     seasons:[{...DETTY, price:280000, minNights:3}],
     dates:{"2026-12-31":450000},
     minNights:2, discounts:[{nights:7, pct:10}, {nights:28, pct:20}],
     cleaning:25000, caution:200000, maxGuests:4, includedGuests:4, extraGuest:0,
     checkIn:"2:00 pm", checkOut:"12:00 noon",
     rules:["No parties or events","No smoking indoors","Valid ID required at check-in"],
     booked:[["2026-12-24","2026-12-28"]]
   }},
  {id:"gwarinpa-duplex-ps5", deal:"shortlet", type:"Duplex", title:"Duplex with PS5 and work room",
   area:"Gwarinpa", city:"Abuja", price:250000, beds:3, baths:3, toilets:4, size:260, parking:2,
   imgs:photos("apt5", 9), agent:"zainab",
   features:["24/7 power","Fast Wi-Fi","PS5","Meeting room","Walk-in wardrobe","Washing machine","Security"],
   desc:"A spacious duplex for groups and work teams: a big bubble sofa and smart TV with a PS5, a dining table for four, and a separate meeting room with office chairs. Upstairs, the main bedroom has a desk and a lit walk-in wardrobe.",
   shortlet:{
     weekend:300000,
     seasons:[{...DETTY, price:400000, minNights:3}],
     dates:{"2026-12-31":600000},
     minNights:2, discounts:[{nights:7, pct:10}, {nights:28, pct:20}],
     cleaning:35000, caution:250000, maxGuests:6, includedGuests:6, extraGuest:20000,
     checkIn:"2:00 pm", checkOut:"12:00 noon",
     rules:["No parties without approval","No smoking indoors","Valid ID required at check-in","Up to 6 guests"],
     booked:[["2026-12-18","2026-12-21"]]
   }},
  {id:"lekki-pool-duplex", deal:"shortlet", type:"Duplex", title:"Luxury duplex with pool and game room",
   area:"Lekki", city:"Lagos", price:850000, beds:5, baths:5, toilets:6, size:600, parking:4,
   featured:true, imgs:photos("apt6", 10), agent:"tola",
   features:["24/7 power","Fast Wi-Fi","Swimming pool","Pool table","Wine wall","Kitchen island","Two lounges","Gated estate"],
   desc:"Our signature home for celebrations and family trips. Two lounges (one made for match days), a glass wine wall beside the dining room, a kitchen with an island and its own TV, a garden lounge with a pool table, and a pool. The main suite has a lit mirror and a double-sink bathroom.",
   shortlet:{
     weekend:1000000,
     seasons:[{...DETTY, price:1500000, minNights:4}],
     dates:{"2026-12-31":2500000},
     minNights:2, discounts:[{nights:7, pct:10}, {nights:28, pct:20}],
     cleaning:80000, caution:1000000, maxGuests:10, includedGuests:8, extraGuest:50000,
     checkIn:"3:00 pm", checkOut:"11:00 am",
     rules:["Events only with written approval","No smoking indoors","Valid ID for every adult guest","Caution deposit refunded within 72 hours"],
     booked:[["2026-12-20","2026-12-27"]]
   }},
];

/* Hosts: booking requests for a listing go to its host's WhatsApp. Replace with your real team. */
const AGENTS = {
  tola:   {name:"Tola Adeyemi",  role:"Host · Lagos",  phone:"2349125837823", photo:""},
  zainab: {name:"Zainab Bello",  role:"Host · Abuja",  phone:"2349125837823", photo:""},
};
