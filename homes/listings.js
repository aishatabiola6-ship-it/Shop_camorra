/* Shortlet apartments: edit, add or remove them here.
   price:  the usual price per night (Sunday to Thursday).
   imgs:   photo file names in img/. Leave the list empty and the page draws an illustration instead.
   agent:  the id of a host in AGENTS below; booking requests go to their WhatsApp.

   shortlet: {...} sets the custom prices and rules. For each night the page uses, in this order:
     a price in dates, then a season that covers that night, then the weekend price (Friday and Saturday nights), then price.
   Dates are "YYYY-MM-DD". A booked range is [first night, checkout day]:
     ["2026-12-20","2026-12-23"] blocks the nights of the 20th, 21st and 22nd. */
const DETTY = {name:"Detty December", from:"2026-12-15", to:"2027-01-05"};

const LISTINGS = [
  {id:"vi-1bed-pool", deal:"shortlet", type:"Apartment", title:"Luxury 1-bedroom with pool",
   area:"Victoria Island", city:"Lagos", price:85000, beds:1, baths:1, toilets:2, size:80, parking:1,
   featured:true, imgs:["curved-sofa.jpg","black-wall.jpg","white-kitchen.jpg"], agent:"tola",
   features:["24/7 power","Fast Wi-Fi","Swimming pool","Gym","Netflix & smart TV","Fully equipped kitchen","Security"],
   desc:"A calm, fully serviced apartment off Adeola Odeku, minutes from the restaurants and beach clubs of VI. Fresh linen, toiletries and housekeeping on request.",
   shortlet:{
     weekend:100000,
     seasons:[{...DETTY, price:140000, minNights:3}],
     dates:{"2026-12-24":180000, "2026-12-25":180000, "2026-12-31":250000},
     minNights:2, discounts:[{nights:7, pct:10}, {nights:28, pct:25}],
     cleaning:15000, caution:100000, maxGuests:2, includedGuests:2, extraGuest:0,
     checkIn:"2:00 pm", checkOut:"12:00 noon",
     rules:["No parties or events","No smoking indoors","Valid ID required at check-in","Caution deposit refunded within 48 hours of checkout"],
     booked:[["2026-12-19","2026-12-22"],["2027-01-02","2027-01-04"]]
   }},
  {id:"lekki-3bed-family", deal:"shortlet", type:"Apartment", title:"3-bedroom for families and groups",
   area:"Lekki Phase 1", city:"Lagos", price:180000, beds:3, baths:3, toilets:4, size:210, parking:2,
   featured:true, imgs:["double-height.jpg","open-living.jpg","grey-kitchen.jpg"], agent:"tola",
   features:["24/7 power","Fast Wi-Fi","PS5","Swimming pool","Rooftop lounge","Washing machine","Security"],
   desc:"Spacious apartment in a quiet gated estate, close to Admiralty Way and the Lekki–Ikoyi Link Bridge. Three ensuite bedrooms, a big lounge and a kitchen made for long stays.",
   shortlet:{
     weekend:210000,
     seasons:[{...DETTY, price:300000, minNights:4}],
     dates:{"2026-12-31":450000},
     minNights:2, discounts:[{nights:7, pct:10}, {nights:30, pct:20}],
     cleaning:25000, caution:200000, maxGuests:8, includedGuests:6, extraGuest:15000,
     checkIn:"2:00 pm", checkOut:"12:00 noon",
     rules:["No parties without approval","No smoking indoors","Valid ID required at check-in","Up to 8 guests; 6 included in the price"],
     booked:[["2026-12-26","2026-12-30"]]
   }},
  {id:"ikoyi-2bed-marble", deal:"shortlet", type:"Apartment", title:"2-bedroom with lagoon views",
   area:"Old Ikoyi", city:"Lagos", price:150000, beds:2, baths:2, toilets:3, size:160, parking:1,
   featured:true, imgs:["marble-living.jpg","white-kitchen.jpg","white-living.jpg"], agent:"tola",
   features:["24/7 power","Fast Wi-Fi","Lagoon view","Elevator","Gym","Concierge","Security"],
   desc:"High-floor apartment with marble floors and a wall of glass facing the lagoon. Quiet, central and five minutes from Falomo.",
   shortlet:{
     weekend:170000,
     seasons:[{...DETTY, price:230000, minNights:3}],
     dates:{"2026-12-31":350000},
     minNights:2, discounts:[{nights:7, pct:10}, {nights:28, pct:20}],
     cleaning:20000, caution:150000, maxGuests:4, includedGuests:4, extraGuest:0,
     checkIn:"2:00 pm", checkOut:"12:00 noon",
     rules:["No parties or events","No smoking indoors","Valid ID required at check-in"],
     booked:[["2026-12-22","2026-12-27"]]
   }},
  {id:"banana-island-5bed-villa", deal:"shortlet", type:"Duplex", title:"5-bedroom villa with garden",
   area:"Banana Island", city:"Lagos", price:450000, beds:5, baths:6, toilets:7, size:650, parking:4,
   imgs:["exterior.jpg","double-height.jpg","open-living.jpg","grey-kitchen.jpg"], agent:"tola",
   features:["24/7 power","Fast Wi-Fi","Garden","Cinema room","Chef on request","Staff quarters","Gated estate"],
   desc:"A whole modern home for special trips and family reunions: double-height living room, garden, cinema room and a kitchen big enough for a private chef.",
   shortlet:{
     weekend:520000,
     seasons:[{...DETTY, price:750000, minNights:5}],
     dates:{"2026-12-31":1200000},
     minNights:3, discounts:[{nights:7, pct:10}, {nights:28, pct:20}],
     cleaning:60000, caution:500000, maxGuests:10, includedGuests:8, extraGuest:30000,
     checkIn:"3:00 pm", checkOut:"11:00 am",
     rules:["Events only with written approval","No smoking indoors","Valid ID for every adult guest","Security deposit refunded within 72 hours"],
     booked:[["2026-12-20","2026-12-27"]]
   }},
  {id:"lekki-studio", deal:"shortlet", type:"Apartment", title:"Cosy studio for solo trips",
   area:"Lekki Phase 1", city:"Lagos", price:55000, beds:1, baths:1, toilets:1, size:45, parking:1,
   imgs:["black-wall.jpg","warm-kitchen.jpg"], agent:"tola",
   features:["24/7 power","Fast Wi-Fi","Work desk","Smart TV","Kitchenette","Security"],
   desc:"A neat studio with a proper work desk and fast Wi-Fi, ideal for work trips. Walk to cafés, gyms and shops on Admiralty Way.",
   shortlet:{
     weekend:65000,
     seasons:[{...DETTY, price:90000, minNights:2}],
     dates:{"2026-12-31":130000},
     minNights:1, discounts:[{nights:7, pct:10}, {nights:28, pct:25}],
     cleaning:8000, caution:50000, maxGuests:2, includedGuests:2, extraGuest:0,
     checkIn:"2:00 pm", checkOut:"12:00 noon",
     rules:["No parties","No smoking indoors","Valid ID required at check-in"],
     booked:[["2026-12-11","2026-12-14"]]
   }},
  {id:"maitama-4bed-penthouse", deal:"shortlet", type:"Apartment", title:"4-bedroom penthouse",
   area:"Maitama", city:"Abuja", price:280000, beds:4, baths:4, toilets:5, size:380, parking:3,
   featured:true, imgs:["gold-stairs.jpg","double-height.jpg","warm-kitchen.jpg"], agent:"zainab",
   features:["24/7 power","Fast Wi-Fi","Private terrace","Elevator","Gym","Smart home","Security"],
   desc:"A two-level penthouse with a glowing floating staircase, a private terrace and views across Maitama. Close to embassies, Transcorp and the city's best restaurants.",
   shortlet:{
     weekend:320000,
     seasons:[{...DETTY, price:420000, minNights:3}],
     dates:{"2026-12-31":600000},
     minNights:2, discounts:[{nights:7, pct:10}, {nights:28, pct:20}],
     cleaning:35000, caution:300000, maxGuests:8, includedGuests:6, extraGuest:20000,
     checkIn:"2:00 pm", checkOut:"12:00 noon",
     rules:["No parties without approval","No smoking indoors","Valid ID required at check-in"],
     booked:[["2026-12-18","2026-12-21"]]
   }},
  {id:"wuse2-2bed", deal:"shortlet", type:"Apartment", title:"2-bedroom near Wuse Market",
   area:"Wuse 2", city:"Abuja", price:95000, beds:2, baths:2, toilets:3, size:130, parking:1,
   imgs:["white-living.jpg","grey-kitchen.jpg"], agent:"zainab",
   features:["24/7 power","Fast Wi-Fi","Smart TV","Washing machine","Balcony","Security"],
   desc:"Bright, modern apartment on a quiet street off Aminu Kano Crescent, close to restaurants, banks and Wuse Market.",
   shortlet:{
     weekend:110000,
     seasons:[{...DETTY, price:150000, minNights:3}],
     dates:{"2026-12-31":220000},
     minNights:2, discounts:[{nights:7, pct:10}, {nights:28, pct:25}],
     cleaning:15000, caution:100000, maxGuests:4, includedGuests:4, extraGuest:0,
     checkIn:"2:00 pm", checkOut:"12:00 noon",
     rules:["No parties or events","No smoking indoors","Valid ID required at check-in"],
     booked:[["2026-12-24","2026-12-28"]]
   }},
];

/* Hosts: booking requests for a listing go to its host's WhatsApp. Replace with your real team. */
const AGENTS = {
  tola:   {name:"Tola Adeyemi",  role:"Host · Lagos",  phone:"2349125837823", photo:""},
  zainab: {name:"Zainab Bello",  role:"Host · Abuja",  phone:"2349125837823", photo:""},
};
