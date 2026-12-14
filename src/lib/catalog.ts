export const categories = [
 {name:"Senator Wear",slug:"senator-wear",description:"Refined native tailoring for every occasion.",tone:"sand"},
 {name:"Agbada",slug:"agbada",description:"Statement pieces rooted in African elegance.",tone:"clay"},
 {name:"Kaftans",slug:"kaftans",description:"Relaxed silhouettes with a considered finish.",tone:"olive"},
 {name:"Suits & Blazers",slug:"suits-and-blazers",description:"Sharp tailoring for formal moments.",tone:"slate"},
 {name:"Shirts",slug:"shirts",description:"Everyday essentials, elevated.",tone:"cream"},
 {name:"Trousers",slug:"trousers",description:"A clean fit from workdays to weekends.",tone:"stone"}
];
export const previewProducts = [
 {name:"The Signature Senator",slug:"signature-senator",category:"Senator Wear",price:85000,tone:"sand",tag:"Featured"},
 {name:"Heritage Agbada Set",slug:"heritage-agbada",category:"Agbada",price:180000,tone:"clay",tag:"Bestseller"},
 {name:"Modern Classic Kaftan",slug:"modern-classic-kaftan",category:"Kaftans",price:65000,tone:"olive"},
 {name:"The Occasion Blazer",slug:"occasion-blazer",category:"Suits & Blazers",price:125000,tone:"slate"}
];
export const naira=(amount:number)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(amount);
