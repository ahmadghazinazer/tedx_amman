export const TICKET_TIERS = [
  {
    name: "Class C Maxima",
    description: "Uppermost seating - Includes Food, Snacks, Drinks, AutoStrad Band & DJ and the full TEDxAmman Experience.",
    price: 40,
    priceStr: "40.00 JOD",
    isSoldOut: false,
    theme: {
      bg: "bg-black/40 backdrop-blur-md",
      border: "border-white/10 hover:border-white/30",
      text: "text-white",
      btn: "bg-white/10 text-white hover:bg-white hover:text-black border border-white/20",
      tag: "bg-white/10 text-gray-300 border border-white/20"
    }
  },
  {
    name: "Class B Media",
    description: "Middle Seating - Includes Food, Snacks, Drinks, AutoStrad Band & DJ and the full TEDxAmman Experience.",
    price: 65,
    priceStr: "65.00 JOD",
    isSoldOut: false,
    theme: {
      bg: "bg-black/50 backdrop-blur-md",
      border: "border-white/20 hover:border-ted-red/50",
      text: "text-white",
      btn: "bg-white/20 text-white hover:bg-ted-red hover:border-ted-red border border-white/30",
      tag: "bg-white/20 text-gray-200 border border-white/30"
    }
  },
  {
    name: "Class A Prima",
    description: "Middle seats (premium) - Includes Food, Snacks, Drinks, AutoStrad Band & DJ and the full TEDxAmman Experience.",
    price: 85,
    priceStr: "85.00 JOD",
    isSoldOut: false,
    theme: {
      bg: "bg-[#0a0505]/80 backdrop-blur-md",
      border: "border-ted-red/40 hover:border-ted-red hover:shadow-[0_0_30px_rgba(230,43,30,0.15)]",
      text: "text-white",
      btn: "bg-ted-red/90 text-white hover:bg-ted-red shadow-lg",
      tag: "bg-ted-red/20 text-red-200 border border-ted-red/30"
    }
  },
  {
    name: "Orchestra Class (VIP)",
    description: "Front/central (Orchestra Luxury) seats - Includes Food, Snacks, Drinks, AutoStrad Band & DJ and the full TEDxAmman Experience.",
    price: 150,
    priceStr: "150.00 JOD",
    isSoldOut: false,
    theme: {
      bg: "bg-gradient-to-r from-black via-red-950/20 to-black backdrop-blur-md",
      border: "border-ted-red/60 hover:border-ted-red hover:shadow-[0_0_40px_rgba(230,43,30,0.3)]",
      text: "text-white",
      btn: "bg-ted-red text-white hover:bg-red-700 shadow-[0_0_20px_rgba(230,43,30,0.4)]",
      tag: "bg-ted-red text-white border border-red-500"
    }
  },
  {
    name: "Networking Class + Luxury Dinner",
    description: "All Orchestra benefits, plus an exclusive VIP dinner at Signia by Hilton Amman. The confirmed dinner date and time will be shared directly with networking ticket holders.",
    price: 177,
    priceStr: "177.00 JOD",
    isSoldOut: false,
    theme: {
      bg: "bg-gradient-to-r from-red-950/30 via-black to-red-950/30 backdrop-blur-md",
      border: "border-ted-red hover:border-red-400 hover:shadow-[0_0_50px_rgba(230,43,30,0.5)]",
      text: "text-white",
      btn: "bg-white text-ted-red hover:bg-gray-200 shadow-[0_0_20px_rgba(255,255,255,0.2)]",
      tag: "bg-white text-ted-red font-black"
    }
  }
];
