const products = [
  {
    id: "1",
    name: "Void Tee",
    description: "Das klassische Geeds-Shirt. Handgezeichnetes Motiv eines schwarzen Loches auf weichem Baumwollstoff. Minimalistisch, kosmisch, zeitlos.",
    price: 40,
    images: ["https://cdn.geeds.store/api/v2/assets/images/tee/standard/product.jpg"],
    oldPrice: 45,
    colors: [
      {
        name: "Weiß-Blau",
        hex: ["#ffffff","#2473b4"],
        images: ["https://cdn.geeds.store/api/v2/assets/images/tee/standard/white-blue/front.png", "https://cdn.geeds.store/api/v2/assets/images/tee/standard/white-blue/back.png"]
      },
      {
        name: "Weiß-Schwarz",
        hex: ["#ffffff", "#000000"],
        images: ["https://cdn.geeds.store/api/v2/assets/images/tee/standard/white-black/front.png", "https://cdn.geeds.store/api/v2/assets/images/tee/standard/white-black/back.png"]
      },
      {
        name: "Schwarz",
        hex: "#000000",
        images: ["https://cdn.geeds.store/api/v2/assets/images/tee/standard/black/front.png", "https://cdn.geeds.store/api/v2/assets/images/tee/standard/black/back.png"]
      },
      {
        name: "Navy Blue",
        hex: "#2e334cff",
        images: ["https://cdn.geeds.store/api/v2/assets/images/tee/standard/navy/front.png","https://cdn.geeds.store/api/v2/assets/images/tee/standard/navy/back.png"]
      },
      {
        name: "Desert Dust",
        hex: "#c4b6a6",
        images: ["https://cdn.geeds.store/api/v2/assets/images/tee/standard/desert/front.png","https://cdn.geeds.store/api/v2/assets/images/tee/standard/desert/back.png"]
      },
      {
        name: "Misty Green",
        hex: "#a6ceb2",
        images: ["https://cdn.geeds.store/api/v2/assets/images/tee/standard/misty/front.png","https://cdn.geeds.store/api/v2/assets/images/tee/standard/misty/back.png"]
      }
    ],
    sizes: ["S", "M", "L", "XL"],
    material: "100% Bio-Baumwolle, 240g/m²",
    category: "t-shirts",
    featured: true,
    in_stock: true,
    sort_order: 1
  },
  {
    id: "2",
    name: "Solar System Hoodie",
    description: "Oversized Hoodie mit handgezeichnetem Sonnensystem-Motiv. Dein Portal ins Nichts.",
    images: ["https://cdn.geeds.store/api/v2/assets/images/pullover/hoodie/solar/product.jpg"],
    price: 89,
    colors: [
      {
        name: "Schwarz",
        hex: "#000000",
        images: ["https://cdn.geeds.store/api/v2/assets/images/pullover/hoodie/solar/black/front.png", "https://cdn.geeds.store/api/v2/assets/images/pullover/hoodie/solar/black/back.png","https://cdn.geeds.store/api/v2/assets/images/pullover/hoodie/solar/black/front-zoomed.png", "https://cdn.geeds.store/api/v2/assets/images/pullover/hoodie/solar/black/logo.png"]
      },
      {
        name: "Weiß",
        hex: "#ffffff",
        images: ["https://cdn.geeds.store/api/v2/assets/images/pullover/hoodie/solar/white/front.png", "https://cdn.geeds.store/api/v2/assets/images/pullover/hoodie/solar/white/back.png","https://cdn.geeds.store/api/v2/assets/images/pullover/hoodie/solar/white/front-zoomed.png", "https://cdn.geeds.store/api/v2/assets/images/pullover/hoodie/solar/white/logo.png"]
      }

    ],
    sizes: ["S", "M", "L", "XL", "XXL"],
    material: "80% Bio-Baumwolle, 20% recyceltes Polyester, 320g/m²",
    category: "hoodiesnsweats",
    featured: true,
    in_stock: true,
    sort_order: 2
  },
  {
    id: "3",
    name: "Star-Rider Tee",
    description: "Das Geeds Maskottchen auf deinem Shirt. Gezeichnet in der Leere, getragen auf der Erde.",
    price: 35,
    oldPrice: 40,
    colors: [
      {
        name: "Stargazer",
        hex: "#394f5c",
        images: ["https://cdn.geeds.store/api/v2/assets/images/tee/star-rider/stargazer/front.png", "https://cdn.geeds.store/api/v2/assets/images/tee/star-rider/stargazer/back.png"]
      },      
      {
        name: "Weiß",
        hex: "#ffffff",
        images: ["https://cdn.geeds.store/api/v2/assets/images/tee/star-rider/white/front.png", "https://cdn.geeds.store/api/v2/assets/images/tee/star-rider/white/back.png"]
      },
      {
        name: "Schwarz",
        hex: "#000000ff",
        images: ["https://cdn.geeds.store/api/v2/assets/images/tee/star-rider/black/front.png", "https://cdn.geeds.store/api/v2/assets/images/tee/star-rider/black/back.png"]
      }
    ],
    sizes: ["S", "M", "L", "XL"],
    material: "100% Bio-Baumwolle, 240g/m²",
    category: "t-shirts",
    featured: true,
    in_stock: true,
    sort_order: 3
  },
  {
    id: "4",
    name: "GEEDS Basic Tee",
    description: "Ein hangezeichneter Geeds-Text auf deinem Shirt. Vom Kosmos für dich.",
    price: 35,
    colors: [
      {
        name: "Desert Dust",
        hex: "#c4b6a6",
        images: ["https://cdn.geeds.store/api/v2/assets/images/tee/geeds-base/dust/front.png", "https://cdn.geeds.store/api/v2/assets/images/tee/geeds-base/dust/back.png"]
      },   
      {
        name: "Weiß",
        hex: "#ffffff",
        images: ["https://cdn.geeds.store/api/v2/assets/images/tee/geeds-base/white/front.png", "https://cdn.geeds.store/api/v2/assets/images/tee/geeds-base/white/back.png"]
      },
      {
        name: "Hazel Green",
        hex: "#a6ceb1",
        images: ["https://cdn.geeds.store/api/v2/assets/images/tee/geeds-base/hazel/front.png", "https://cdn.geeds.store/api/v2/assets/images/tee/geeds-base/hazel/back.png"]
      }
    ],
    sizes: ["S", "M", "L", "XL"],
    material: "100% Bio-Baumwolle, 240g/m²",
    category: "t-shirts",
    featured: true,
    in_stock: true,
    sort_order: 4
  },
  {
    id: "5",
    name: "Orbit Socks",
    description: "Ein Paar weiche Tennissocken. Ausgespuckt von einem schwarzen Loch. Landet genau vor deiner Haustür.",
    price: 25,
    colors: [
      {
        name: "Drunkelgrau",
        hex: "#212121ff",
        images: ["https://cdn.geeds.store/api/v2/assets/images/socks/blackhole/black/right.png", "https://cdn.geeds.store/api/v2/assets/images/socks/blackhole/black/left.png"]
      }
    ],
    sizes: ["S", "M", "L", "XL"],
    material: "55% Bio-Baumwolle (Fußbett), 35% recycled Polyester (Schaft), 7% Polyamid, 3% Elasthan",
    category: "pants",
    featured: false,
    in_stock: true,
    sort_order: 4
  },
  {
    id: "6",
    name: "Star-Rider Cap",
    description: "Die Kappe mit besticktem Star-Rider Geeds Maskottchen. Unisex.",
    price: 35,
    colors: [
      {
        name: "Navy",
        hex: "#002e59",
        images: ["https://cdn.geeds.store/api/v2/assets/images/caps/star-rider/navy/front.png", "https://cdn.geeds.store/api/v2/assets/images/caps/star-rider/navy/back.png", "https://cdn.geeds.store/api/v2/assets/images/caps/star-rider/navy/bottom.png"]
      },
      {
        name: "Schwarz",
        hex: "#1a1a1a",
        images: ["https://cdn.geeds.store/api/v2/assets/images/caps/star-rider/black/front.png", "https://cdn.geeds.store/api/v2/assets/images/caps/star-rider/black/back.png", "https://cdn.geeds.store/api/v2/assets/images/caps/star-rider/black/bottom.png"]
      }
    ],
    sizes: ["One Size"],
    material: "100% Baumwolle",
    category: "accessories",
    featured: false,
    in_stock: true,
    sort_order: 5
  },
  {
    id: "7",
    name: "GEEDS Sweater",
    description: "Heavyweight Oversized Sweatshirt mit Der Black-Hole Geeds Grafik vorne und dem Chaos-Bild auf dem Rücken. Limitierte Edition.",
    price: 55,
    colors: [
      {
        name: "Creme",
        hex: "#f2eadc",
        images: ["https://cdn.geeds.store/api/v2/assets/images/pullover/sweater/standard/creme/front.png", "https://cdn.geeds.store/api/v2/assets/images/pullover/sweater/standard/creme/back.png"]
      }
    ],
    sizes: ["M", "L", "XL"],
    material: "100% Bio-Baumwolle, 400g/m²",
    category: "hoodiesnsweats",
    featured: true,
    in_stock: true,
    sort_order: 6
  },
  {
    id: "8",
    name: "Classic Longsleeve",
    description: "Leichtes Langarmshirt im Classic Geeds style. In den besten Farben perfekt für dich gemacht!",
    price: 27,
    oldPrice: 30,
    colors: [
      {
        name: "Burgunder Rot",
        hex: "#4d2c33",
        images: ["https://cdn.geeds.store/api/v2/assets/images/longsleeves/standard/burgundy/front.png", "https://cdn.geeds.store/api/v2/assets/images/longsleeves/standard/burgundy/back.png"]
      },
      {
        name: "Navy Blue",
        hex: "#2e334cff",
        images: ["https://cdn.geeds.store/api/v2/assets/images/longsleeves/standard/navy/front.png", "https://cdn.geeds.store/api/v2/assets/images/longsleeves/standard/navy/back.png"]
      },
      {
        name: "Schwarz",
        hex: "#000000",
        images: ["https://cdn.geeds.store/api/v2/assets/images/longsleeves/standard/black/front.png", "https://cdn.geeds.store/api/v2/assets/images/longsleeves/standard/black/back.png"]
      },
      {
        name: "Creme",
        hex: "#f2eadc",
        images: ["https://cdn.geeds.store/api/v2/assets/images/longsleeves/standard/creme/front.png", "https://cdn.geeds.store/api/v2/assets/images/longsleeves/standard/creme/back.png"]
      }
    ],
    sizes: ["M", "L", "XL"],
    material: "100 % gekämmte Bio-Baumwolle, 180g/m²",
    category: "longsleeves",
    featured: true,
    in_stock: true,
    sort_order: 6
  },
  {
    id: "9",
    name: "GEEDS Basic Longsleeve",
    description: "Leichtes Langarmshirt mit hangezeichnetem Geeds-Text. Volle Armbedeckung für noch mehr Void-Qualität!",
    price: 27,
    oldPrice: 30,
    colors: [
      {
        name: "Glazed Green",
        hex: "#294c42ff",
        images: ["https://cdn.geeds.store/api/v2/assets/images/longsleeves/star-rider/green/front.png", "https://cdn.geeds.store/api/v2/assets/images/longsleeves/star-rider/green/back.png"]
      },
      {
        name: "Schwarz",
        hex: "#000000ff",
        images: ["https://cdn.geeds.store/api/v2/assets/images/longsleeves/star-rider/black/front.png", "https://cdn.geeds.store/api/v2/assets/images/longsleeves/star-rider/black/back.png"]
      },
      {
        name: "Weiß",
        hex: "#ffffffff",
        images: ["https://cdn.geeds.store/api/v2/assets/images/longsleeves/star-rider/white/front.png", "https://cdn.geeds.store/api/v2/assets/images/longsleeves/star-rider/white/back.png"]
      }
    ],
    sizes: ["M", "L", "XL"],
    material: "100 % gekämmte Bio-Baumwolle, 180g/m²",
    category: "longsleeves",
    featured: true,
    in_stock: true,
    sort_order: 6
  }
];

export default products;
