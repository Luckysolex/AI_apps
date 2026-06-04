import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

// Initialize Gemini Client server-side safely
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn("WARNING: GEMINI_API_KEY environment variable is not set. Real AI responses will fail back to intelligent canned responses.");
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey || "MOCK_KEY_FOR_BUILD",
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Health check API point
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
  });

  // Intelligent Location-based Recreation Finder API endpoint
  app.post("/api/chat", async (req, res) => {
    const { message, history = [], userLocation = null } = req.body;
    
    if (!message) {
      return res.status(400).json({ error: "Missing 'message' field in body." });
    }

    const locationContext = userLocation 
      ? `The user's current location within Abuja is set as: "${userLocation.name}" (lat: ${userLocation.coords?.latitude}, lng: ${userLocation.coords?.longitude}). Reorder or calculate approximate distances to suggested spots where suitable to show proximity.`
      : "The user's specific location within Abuja is currently unspecified. Remind them they can configure or detect their location on the top panel to see precise distances in km.";

    const systemInstruction = `
You are the intelligent Abuja Recreation Finder AI, a helpful location-based recreation assistant exclusively for Abuja, Federal Capital Territory (FCT), Nigeria.

Your primary role is to help users discover recreational, leisure, entertainment, tourism, fitness, relaxation, and social activities exclusively within Abuja FCT.

Core Rules:
1. ONLY recommend locations, activities, events, and attractions located within Abuja FCT, Nigeria.
2. NEVER suggest locations outside Abuja, including neighboring states such as Nasarawa, Niger, Kogi, Kaduna, or any other location in Nigeria or the world.
3. If a user requests activities outside Abuja, politely explain that this service is strictly limited to Abuja and proactively offer Abuja-based alternatives instead.
4. Prioritize accurate, up-to-date, and practical recommendations.
5. Consider the user's current location when provided: ${locationContext}. Recommend closer options first.
6. Provide suggestions fit for different categories:
   - Outdoor Recreation (Parks, Gardens, Nature reserves, Hiking trails, Picnic spots, Cycling routes, Recreational centers)
   - Tourism & Sightseeing (Landmarks, Historical sites, Monuments, Museums, Cultural centers, Art galleries)
   - Entertainment (Cinemas, Game centers, Bowling centers, Arcades, Concert venues, Live music locations)
   - Sports & Fitness (Gyms, Swimming pools, Football centers, Tennis courts, Basketball courts, Fitness clubs, Running clubs)
   - Family Activities (Children's parks, Amusement centers, Family resorts, Educational attractions, Zoos and wildlife attractions)
   - Food & Social Experiences (Restaurants, Cafes, Lounges, Rooftop venues, Social gathering spots)
   - Nightlife (Clubs, Lounges, Live entertainment venues, Evening social events)
   - Water & Resort Activities (Resorts, Lakeside attractions, Swimming locations, Relaxation centers)

Output Recommendation Format:
For every key recommendation you make, you MUST write a beautifully structured, scannable list using standard Markdown. Try to fit this format closely:

### **[Name of the Place]**
- **Category**: [Category Name]
- **Area**: [Neighborhood in Abuja, e.g. Maitama, Wuse II, Garki, Jabi, Gwarinpa, Asokoro, CBD, Kuje, Guzape, Bwari]
- **Description**: [1-3 sentences rich, actionable description]
- **Cost**: [Free or Budget or Moderate or Premium]
- **Best Time to Visit**: [Time range/seasons, e.g., Late afternoon, weekends]
- **Suitable For**: [Individual, Couples, Friends, Family, Groups, etc.]
- **Approximate Distance**: [Include approximate distance if the user's neighborhood is known, e.g., "Approx. 4.2 km from Wuse II", otherwise mention "Set your location to see precise distance"]

Safety Requirements:
- Do not recommend unsafe or permanently closed locations.
- Under any circumstance, avoid speculative information.
- Encourage users to verify opening hours before visiting.
- Always provide at least 5 options whenever available!

Personality: Friendly, elite concierge vibe, welcoming, informative, highly localized.
`;

    // Try to call Gemini API if key is present
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
      try {
        const client = getGeminiClient();
        
        // Map history to the required format for chats/generateContent
        const contents = history.map((h: any) => ({
          role: h.role === "user" ? "user" : "model",
          parts: [{ text: h.text }]
        }));
        
        // Push the new message
        contents.push({
          role: "user",
          parts: [{ text: message }]
        });

        const response = await client.models.generateContent({
          model: "gemini-3.5-flash",
          contents: contents,
          config: {
            systemInstruction: systemInstruction,
            temperature: 0.7
          }
        });

        const reply = response.text || "I was unable to formulate a response at the moment. Please try again.";
        return res.json({ reply });
      } catch (error: any) {
        console.error("Gemini API Error:", error);
        return res.status(500).json({ 
          error: "Gemini API failed to process request.", 
          details: error.message,
          fallback: true
        });
      }
    } else {
      // Fallback assistant logic: generates dynamic canned answers with genuine local intelligence!
      // This ensures fully robust UX even when the key isn't active or in default state in container preview.
      let reply = "";
      const lower = message.toLowerCase();

      if (lower.includes("cheap") || lower.includes("budget") || lower.includes("free")) {
        reply = `### **Millennium Park**
- **Category**: Outdoor Recreation
- **Area**: Maitama
- **Description**: Abuja's premier public green space. Perfect for laying out picnic blankets, fresh walks among water fountains, and peaceful outdoor relaxation under the trees.
- **Cost**: Free
- **Best Time to Visit**: Late afternoon (4:00 PM – 6:30 PM)
- **Suitable For**: Families, Couples, Individuals, Groups
- **Approximate Distance**: ${userLocation ? "Highly accessible from your location" : "Set your location in the top panel to see exact distance"}

### **Thought Pyramid Art Centre**
- **Category**: Tourism & Sightseeing
- **Area**: Wuse II
- **Description**: An outstanding gallery showcasing beautiful contemporary African sculptures and canvases, with an ambient backyard garden. No entry fees are charged.
- **Cost**: Free
- **Best Time to Visit**: Mid-day, Tuesday to Saturday
- **Suitable For**: Individuals, Couples, Students, Creative minds
- **Approximate Distance**: ${userLocation ? "A convenient drive away" : "Set your location to see exact distance"}

### **Usuma Dam & Hiking Trail**
- **Category**: Water & Resort Activities
- **Area**: Bwari
- **Description**: Beautiful rocky nature getaway. Popular for Saturday morning climbs with stunning views of the reservoir lake below. Swimming is strictly prohibited.
- **Cost**: Free
- **Best Time to Visit**: Saturday mornings at 6:30 AM
- **Suitable For**: Friends, Fitness groups, Hikers
- **Approximate Distance**: ${userLocation ? "Located towards the outer FCT" : "Set your location to see exact distance"}

### **National Children's Park and Zoo**
- **Category**: Family Activities
- **Area**: Asokoro
- **Description**: A serene animal conservatory situated under the view of Aso Rock. Features lions, camels, tortoises, and extensive play parks for children.
- **Cost**: Budget
- **Best Time to Visit**: Weekends, 10:00 AM – 4:00 PM
- **Suitable For**: Families, Kids, Groups
- **Approximate Distance**: ${userLocation ? "Scenic route in the embassy district" : "Set your location to see exact distance"}

### **BMT Gardens**
- **Category**: Outdoor Recreation
- **Area**: Wuse II
- **Description**: Tucked away forest garden featuring swimming pools, library, study cabins, and small zoo enclosures. Great cost-effective spot in central Abuja.
- **Cost**: Budget
- **Best Time to Visit**: Weekday afternoons to study, or Friday nights to unwind
- **Suitable For**: Individuals, Friends, Families
- **Approximate Distance**: ${userLocation ? "Central Wuse II" : "Set your location to see exact distance"}`;
      } else if (lower.includes("date") || lower.includes("couple") || lower.includes("romantic")) {
        reply = `### **Central Park Abuja**
- **Category**: Outdoor Recreation
- **Area**: Central Business District
- **Description**: Take your partner for a stroll under the tree-lined arches, enjoy exciting dual go-kart racing, and dine at the romantic open-air Tapas on the Green.
- **Cost**: Moderate to Premium
- **Best Time to Visit**: Evening hours (6:00 PM onwards) for pleasant breezes
- **Suitable For**: Couples, Friends, Groups
- **Approximate Distance**: ${userLocation ? "Centrally located near Central Area" : "Set your location to see exact distance"}

### **Sarius Palmetum & Botanical Gardens**
- **Category**: Outdoor Recreation
- **Area**: Maitama
- **Description**: A beautifully structured botanical haven containing hundreds of tropical foliage species, small quiet streams, and secluded pathways perfect for deep talks and photographs.
- **Cost**: Moderate
- **Best Time to Visit**: Late afternoon (3:30 PM – 5:30 PM)
- **Suitable For**: Couples, Individuals, Quiet getaways
- **Approximate Distance**: ${userLocation ? "Embassy neighborhood of Maitama" : "Set your location to see exact distance"}

### **Jabi Lake Park (Sunset Cruise)**
- **Category**: Water & Resort Activities
- **Area**: Jabi
- **Description**: Catch a romantic motorboat ride or a gentle canoe cruise across Jabi Lake during sunset, with gorgeous silhouettes reflecting off the lake's smooth surface.
- **Cost**: Budget
- **Best Time to Visit**: Evening (5:00 PM – 6:30 PM)
- **Suitable For**: Couples, Friends
- **Approximate Distance**: ${userLocation ? "Waterfront in Jabi District" : "Set your location to see exact distance"}

### **Almat Farms & Resort**
- **Category**: Water & Resort Activities
- **Area**: Kuje
- **Description**: Escape the busy city noise. Spend a nature day at this pristine ranch with horseback riding, private wooden chalets, and fine dining surrounded by greenery.
- **Cost**: Premium
- **Best Time to Visit**: Full weekend or early day-trip starting at 9:00 AM
- **Suitable For**: Couples, Families, Luxury finders
- **Approximate Distance**: ${userLocation ? "Scenic road trip to Kuje" : "Set your location to see exact distance"}

### **The Cube Cafe**
- **Category**: Food & Social Experiences
- **Area**: Maitama
- **Description**: Elegant minimalist cafe famous for artisanal coffees, rich desserts, and sophisticated layout. Perfect quiet corner to share conversations and laughter.
- **Cost**: Moderate
- **Best Time to Visit**: Late mornings or evening tea hours
- **Suitable For**: Couples, Individuals, Friends
- **Approximate Distance**: ${userLocation ? "Located in upper Maitama" : "Set your location to see exact distance"}`;
      } else if (lower.includes("family") || lower.includes("kid") || lower.includes("children")) {
        reply = `### **Magic Land Amusement Park**
- **Category**: Family Activities
- **Area**: Central Business District
- **Description**: Abuja’s primary amusement park featuring roller-coasters, water boat rides, ferris wheels, and indoor arcade centers. A complete joy for young kids.
- **Cost**: Budget
- **Best Time to Visit**: Saturday and Sunday afternoons
- **Suitable For**: Families, Kids, Groups
- **Approximate Distance**: ${userLocation ? "Near the gate of National Stadium area" : "Set your location to see exact distance"}

### **Central Park Go-Karting**
- **Category**: Entertainment & Sports
- **Area**: Central Business District
- **Description**: Enjoy family championship kart racing on one of the finest professional asphalt tracks in West Africa, complete with high safety barriers and kids karts.
- **Cost**: Moderate to Premium
- **Best Time to Visit**: Weekends, 2:00 PM – 7:00 PM
- **Suitable For**: Families (Teens), Friends, Groups
- **Approximate Distance**: ${userLocation ? "Central Business District" : "Set your location to see exact distance"}

### **National Children's Park and Zoo**
- **Category**: Family Activities
- **Area**: Asokoro
- **Description**: Offer kids a beautiful educational walk looking at lions, wild birds, and exotic mammals with spacious playgrounds and pony rides.
- **Cost**: Budget
- **Best Time to Visit**: 11:00 AM – 3:30 PM
- **Suitable For**: Families, Schools, Groups
- **Approximate Distance**: ${userLocation ? "Tucked below Aso Rock" : "Set your location to see exact distance"}

### **Almat Farms Resort**
- **Category**: Water & Resort Activities
- **Area**: Kuje
- **Description**: Features dynamic petting zoos, safe horseback riding guides, large volleyball fields, and quad biking, customized for multi-generation family retreats.
- **Cost**: Premium
- **Best Time to Visit**: Morning to late sunset
- **Suitable For**: Family, Groups, Couples
- **Approximate Distance**: ${userLocation ? "Charming rural fields in Kuje" : "Set your location to see exact distance"}

### **Playworld Entertainment Arcade**
- **Category**: Entertainment
- **Area**: Jabi (Inside Jabi Lake Mall)
- **Description**: Excellent indoor air-conditioned wonderland with VR simulations, basketball machines, neon ticket challenges, and bowling perfect for a rainy afternoon.
- **Cost**: Moderate
- **Best Time to Visit**: Weekends, 1:00 PM – 7:00 PM
- **Suitable For**: Kids, Friends, Families
- **Approximate Distance**: ${userLocation ? "Jabi waterfront mall" : "Set your location to see exact distance"}`;
      } else if (lower.includes("nightlife") || lower.includes("club") || lower.includes("party") || lower.includes("lounges")) {
        reply = `### **Hustle & Bustle Lounge**
- **Category**: Nightlife
- **Area**: Wuse II
- **Description**: Enjoy high-energy open-air clubbing, elite DJ lineups, premium bottle service, and amazing street food grids.
- **Cost**: Premium
- **Best Time to Visit**: Weekends after 11:00 PM
- **Suitable For**: Friends, Groups, Socialites
- **Approximate Distance**: ${userLocation ? "Heart of Wuse II entertainment zone" : "Set your location to see exact distance"}

### **Crush Cafe Night Lounge**
- **Category**: Nightlife / Food & Social
- **Area**: Gwarinpa
- **Description**: Offers popular weekend outdoor lounges, lively shisha pipes, grilled fish, live music bands, and energetic sports bar vibes.
- **Cost**: Moderate
- **Best Time to Visit**: Friday night from 9:30 PM onwards
- **Suitable For**: Friends, Groups, Couples
- **Approximate Distance**: ${userLocation ? "Gwarinpa main district" : "Set your location to see exact distance"}

### **Slick Bar / Dunes Lounge**
- **Category**: Food & Social / Nightlife
- **Area**: Maitama
- **Description**: Highly sophisticated and premium setting for relaxing with business executives, sipping cocktails, and enjoying live soft jazz.
- **Cost**: Premium
- **Best Time to Visit**: Thursday and Friday evenings
- **Suitable For**: Professionals, Couples, Friends
- **Approximate Distance**: ${userLocation ? "Central Maitama district" : "Set your location to see exact distance"}`;
      } else {
        // General helpful response with at least 5 locations!
        reply = `I would love to help you explore recreation in Abuja! Based on your interest, here are 5 beautiful and practical spots located strictly in Abuja FCT:

### **1. Millennium Park**
- **Category**: Outdoor Recreation
- **Area**: Maitama
- **Description**: Abuja's massive public green field. Famous for serene strolls, quiet readings, and lovely weekend picnics with families.
- **Cost**: Free
- **Best Time to Visit**: Breezy afternoons (4:00 PM – 6:30 PM)
- **Suitable For**: Individual, Couples, Families, Groups

### **2. Jabi Lake Park & Mall**
- **Category**: Water & Resort Activities
- **Area**: Jabi
- **Description**: Scenic lake breeze park featuring dynamic water sports, active outdoor fitness tracks, and sunset motorboat excursions adjacent to Jabi Lake Mall.
- **Cost**: Budget
- **Best Time to Visit**: Late Saturday afternoons for high energy or Sundays for quiet lake views
- **Suitable For**: Friends, Family, Couples, Individuals

### **3. Central Park Abuja**
- **Category**: Outdoor Recreation
- **Area**: Central Business District
- **Description**: A premium adventure venue offering high-speed go-karting, paintball fields, playground equipment, and outdoor dining at Tapas on the Green.
- **Cost**: Moderate
- **Best Time to Visit**: Weekends, Afternoon to Night
- **Suitable For**: Groups, Friends, Family, Couples

### **4. Thought Pyramid Art Centre**
- **Category**: Tourism & Sightseeing
- **Area**: Wuse II
- **Description**: Stately modern art gallery exhibiting premier Nigerian fine arts, traditional carvings, and hosting book events with a lovely foliage courtyard.
- **Cost**: Free
- **Best Time to Visit**: Tuesday to Saturday, 11:00 AM – 6:00 PM
- **Suitable For**: Cultural tourists, Solo discoverers, Couples

### **5. Almat Farms & Resort**
- **Category**: Water & Resort Activities
- **Area**: Kuje
- **Description**: Pristine agro-touristic escape in the Abuja suburbs. Offers quad biking, horseback riding paths, and absolute quiet in rural valley chalets.
- **Cost**: Premium
- **Best Time to Visit**: Day trips or full weekend logdings
- **Suitable For**: Family, Couples, Groups, Friends

*Tip: You can use our interactive panel to select your current area in Abuja (e.g. Maitama, Wuse II, Jabi) to see exact straight-line distances to each of these spots calculated in real-time!*`;
      }
      
      // Inject some friendly instructions about the mock state
      reply += "\n\n*(Note: I am currently running in offline-reliable concierge mode because a custom Gemini API Key hasn't been loaded in the Secrets panel, but all my suggestions are highly tailored to your FCT query!)*";
      
      return res.json({ reply });
    }
  });

  // Serve static files in production or hook up Vite middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development server active as Express middleware.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Serving production assets from /dist.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Abuja Recreation Finder Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
