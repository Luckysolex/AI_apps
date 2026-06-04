/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  MapPin,
  Compass,
  Search,
  SlidersHorizontal,
  Sparkles,
  DollarSign,
  Clock,
  Users,
  CheckCircle,
  AlertCircle,
  Navigation,
  ThumbsUp,
  Filter,
  Send,
  Layers,
  Heart,
  Smile,
  Moon,
  Dumbbell,
  Map,
  ExternalLink,
  ChevronRight,
  Activity,
  Award
} from "lucide-react";
import { 
  RecreationCategory, 
  CostLevel, 
  ABUJA_NEIGHBORHOODS, 
  RecreationSpot, 
  FilterOptions, 
  ChatMessage 
} from "./types";
import { ABUJA_RECREATION_SPOTS, calculateDistance } from "./spotsData";

export default function App() {
  // User virtual location (defaults to Wuse II)
  const [currentArea, setCurrentArea] = useState(ABUJA_NEIGHBORHOODS[1]); // Wuse II
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  // Filters State
  const [filters, setFilters] = useState<FilterOptions>({
    category: "All",
    area: "All",
    costLevel: "All",
    searchQuery: ""
  });
  const [sortBy, setSortBy] = useState<"distance" | "rating" | "alphabetical">("distance");

  // Selected Recreation Spot (For detailed view spotlight)
  const [selectedSpot, setSelectedSpot] = useState<RecreationSpot | null>(ABUJA_RECREATION_SPOTS[0]);

  // AI Chat State
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "init-welcome",
      role: "model",
      text: "Kedu! Welcome to Abuja Recreation Finder. I am your specialized location-based recreation AI concierge.\n\nI can suggest beautiful parks, premium date spots, family outings, cheap nature trails, and vibrant nightlife hubs strictly within Abuja FCT. Click one of the quick vibe presets below, or ask me anything!",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [isTyping, setIsTyping] = useState(false);
  
  // Reference for chat auto-scroll
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom of chat when new message arrives
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  // Try to read client geolocation on mount
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser");
      return;
    }
    
    setIsDetectingLocation(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        
        // Find if this is within Abuja coordinates approximately.
        // Roughly latitude 8.4 to 9.3 and longitude 6.8 to 7.8
        const inAbuja = latitude >= 8.2 && latitude <= 9.4 && longitude >= 6.8 && longitude <= 7.9;
        
        if (inAbuja) {
          // Find closest neighborhood from our pre-seeded list to lock virtual address
          let closest = ABUJA_NEIGHBORHOODS[0];
          let minD = Infinity;
          
          ABUJA_NEIGHBORHOODS.forEach((hood) => {
            const d = calculateDistance(latitude, longitude, hood.coords.latitude, hood.coords.longitude);
            if (d < minD) {
              minD = d;
              closest = hood;
            }
          });

          // Create a custom detected area
          setCurrentArea({
            name: `Detected (Near ${closest.name})`,
            coords: { latitude, longitude }
          });
        } else {
          // Outside FCT. Politely default and warn
          setLocationError("Your detected location is outside Abuja. Defaulting to Central Area FCT.");
          // Default to Central Area
          const central = ABUJA_NEIGHBORHOODS.find(n => n.name === "Central Business District") || ABUJA_NEIGHBORHOODS[0];
          setCurrentArea(central);
        }
        setIsDetectingLocation(false);
      },
      (error) => {
        console.error("Geolocation error:", error);
        setLocationError("Permission denied or temporary signal loss. Select neighborhood manually.");
        setIsDetectingLocation(false);
      },
      { timeout: 7000 }
    );
  };

  // Neighborhood drop-down select handler
  const handleNeighborhoodChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selected = ABUJA_NEIGHBORHOODS.find(hood => hood.name === e.target.value);
    if (selected) {
      setCurrentArea(selected);
      setLocationError(null);
    }
  };

  // Map representation math coordinates logic
  const mapWidth = 500;
  const mapHeight = 350;
  const latMin = 8.85; // Lower bounds of Kuje environs
  const latMax = 9.20; // Upper bounds of Bwari environs
  const lngMin = 7.20; // Western bounds
  const lngMax = 7.55; // Eastern bounds of Asokoro/Aso Rock

  const toXY = (lat: number, lng: number) => {
    const xPercent = (lng - lngMin) / (lngMax - lngMin);
    const yPercent = 1 - (lat - latMin) / (latMax - latMin); // Screen coordinates are inverted vertically
    
    return {
      x: Math.max(15, Math.min(mapWidth - 15, xPercent * mapWidth)),
      y: Math.max(15, Math.min(mapHeight - 15, yPercent * mapHeight))
    };
  };

  // Calculated and sorted recreation list based on filters/selected coordinates
  const processedSpots = useMemo(() => {
    return ABUJA_RECREATION_SPOTS.map((spot) => {
      // Calculate real-time straight line distance to currently active user location
      const dist = calculateDistance(
        currentArea.coords.latitude,
        currentArea.coords.longitude,
        spot.coords.latitude,
        spot.coords.longitude
      );
      return { ...spot, distance: dist };
    }).filter((spot) => {
      // Apply filters
      const matchCategory = filters.category === "All" || spot.category === filters.category;
      const matchArea = filters.area === "All" || spot.area.toLowerCase() === filters.area.toLowerCase();
      const matchCost = filters.costLevel === "All" || spot.costLevel === filters.costLevel;
      const matchSearch = filters.searchQuery === "" || 
        spot.name.toLowerCase().includes(filters.searchQuery.toLowerCase()) ||
        spot.description.toLowerCase().includes(filters.searchQuery.toLowerCase()) ||
        spot.area.toLowerCase().includes(filters.searchQuery.toLowerCase());
      
      return matchCategory && matchArea && matchCost && matchSearch;
    }).sort((a, b) => {
      if (sortBy === "distance") {
        return a.distance - b.distance;
      } else if (sortBy === "rating") {
        return b.rating - a.rating;
      } else {
        return a.name.localeCompare(b.name);
      }
    });
  }, [currentArea, filters, sortBy]);

  // Handle direct AI request through text submission
  const handleChatSubmit = async (textToSend?: string) => {
    const messageText = textToSend || chatInput;
    if (!messageText.trim()) return;

    if (!textToSend) {
      setChatInput("");
    }

    // Add user message
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      text: messageText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsTyping(true);

    try {
      // Post query to backend API
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: messageText,
          history: messages,
          userLocation: {
            name: currentArea.name,
            coords: currentArea.coords
          }
        })
      });

      if (!response.ok) {
        throw new Error("Server communication fault");
      }

      const data = await response.json();
      const aiResponseText = data.reply;

      // Scan response to see if any pre-seeded locations were mentioned to offer clickable cards!
      const suggestedSpots: RecreationSpot[] = [];
      ABUJA_RECREATION_SPOTS.forEach((spot) => {
        if (aiResponseText.toLowerCase().includes(spot.name.toLowerCase())) {
          suggestedSpots.push(spot);
        }
      });

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: "model",
        text: aiResponseText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestedSpots: suggestedSpots.length > 0 ? suggestedSpots : undefined
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      console.error(err);
      // Friendly fallback in case network server is lagging or booting
      const fallbackMsg: ChatMessage = {
        id: `ai-err-${Date.now()}`,
        role: "model",
        text: "I experienced a temporary connection hiccup with the cloud API, but I am here in high-reliability mode! Based on your FCT request, I highly recommend verifying opening hours and safety guidelines. Feel free to explore our pre-loaded interactive map and curated spots below which have real-time distance calculators active!",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages((prev) => [...prev, fallbackMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  // Helper colors mapping for beautiful tags
  const getCategoryTheme = (cat: RecreationCategory) => {
    switch (cat) {
      case RecreationCategory.OUTDOOR:
        return { bg: "bg-emerald-50 text-emerald-700 border-emerald-200", marker: "fill-emerald-500 stroke-white" };
      case RecreationCategory.TOURISM:
        return { bg: "bg-amber-50 text-amber-700 border-amber-200", marker: "fill-amber-500 stroke-white" };
      case RecreationCategory.ENTERTAINMENT:
        return { bg: "bg-purple-50 text-purple-700 border-purple-200", marker: "fill-purple-500 stroke-white" };
      case RecreationCategory.SPORTS:
        return { bg: "bg-blue-50 text-blue-700 border-blue-200", marker: "fill-blue-500 stroke-white" };
      case RecreationCategory.FAMILY:
        return { bg: "bg-rose-50 text-rose-700 border-rose-200", marker: "fill-rose-500 stroke-white" };
      case RecreationCategory.FOOD_SOCIAL:
        return { bg: "bg-orange-50 text-orange-700 border-orange-200", marker: "fill-orange-500 stroke-white" };
      case RecreationCategory.NIGHTLIFE:
        return { bg: "bg-slate-900 text-slate-100 border-slate-700", marker: "fill-slate-800 stroke-white" };
      case RecreationCategory.WATER_RESORT:
        return { bg: "bg-cyan-50 text-cyan-700 border-cyan-200", marker: "fill-cyan-500 stroke-white" };
      default:
        return { bg: "bg-stone-50 text-stone-700 border-stone-200", marker: "fill-stone-500 stroke-white" };
    }
  };

  // Category filters setup helper
  const categoryIcons = {
    [RecreationCategory.OUTDOOR]: <Compass className="w-4 h-4 text-emerald-600" />,
    [RecreationCategory.TOURISM]: <Map className="w-4 h-4 text-amber-600" />,
    [RecreationCategory.ENTERTAINMENT]: <Smile className="w-4 h-4 text-purple-600" />,
    [RecreationCategory.SPORTS]: <Dumbbell className="w-4 h-4 text-blue-600" />,
    [RecreationCategory.FAMILY]: <Users className="w-4 h-4 text-rose-600" />,
    [RecreationCategory.FOOD_SOCIAL]: <Smile className="w-4 h-4 text-orange-600" />,
    [RecreationCategory.NIGHTLIFE]: <Moon className="w-4 h-4 text-slate-400" />,
    [RecreationCategory.WATER_RESORT]: <Activity className="w-4 h-4 text-cyan-600" />
  };

  return (
    <div className="min-h-screen flex flex-col font-sans transition-colors duration-300">
      
      {/* Visual Header / Premium Navigation */}
      <header className="sticky top-0 z-40 bg-emerald-900 shrink-0 text-white shadow-md border-b border-emerald-950 px-4 py-3 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center font-bold text-lg text-white shadow">
              A
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white flex items-center gap-2">
                AbujaPulse<span className="font-light text-emerald-300">Finder</span>
                <span className="text-[10px] bg-emerald-800 text-emerald-200 px-2 py-0.5 rounded-full font-medium border border-emerald-700">
                  FCT Verified
                </span>
              </h1>
              <p className="text-xs text-emerald-200/80">
                Discover curated sights, parks, dining, and fitness near your FCT neighborhood
              </p>
            </div>
          </div>

          {/* User Location Center Card */}
          <div className="flex flex-wrap items-center gap-2 text-xs bg-emerald-850 px-3 py-1.5 rounded-full border border-emerald-700">
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-400" />
              <span className="font-medium text-emerald-100">Location:</span>
            </div>

            <select 
              id="neighborhood-select"
              value={currentArea.name.startsWith("Detected") ? currentArea.name : currentArea.name}
              onChange={handleNeighborhoodChange}
              className="text-xs font-semibold text-white bg-transparent border-none outline-none focus:ring-0 cursor-pointer"
            >
              {currentArea.name.startsWith("Detected") && (
                <option value={currentArea.name} className="bg-emerald-900 text-white">{currentArea.name}</option>
              )}
              {ABUJA_NEIGHBORHOODS.map((hood) => (
                <option key={hood.name} value={hood.name} className="bg-emerald-900 text-white">
                  {hood.name}, FCT
                </option>
              ))}
            </select>

            <button
              onClick={handleDetectLocation}
              disabled={isDetectingLocation}
              className="text-[10px] font-semibold text-emerald-100 bg-emerald-800 px-2 py-0.5 rounded-full border border-emerald-700 hover:bg-emerald-750 transition-all flex items-center gap-1"
            >
              <Navigation className="w-2.5 h-2.5 animate-pulse" />
              {isDetectingLocation ? "Seeking..." : "GPS"}
            </button>
          </div>
        </div>
        {locationError && (
          <div className="max-w-7xl mx-auto mt-2 px-1 text-xs text-amber-300 flex items-center gap-1.5 font-medium animate-fadeIn">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>{locationError}</span>
          </div>
        )}
      </header>

      {/* Main Content Workspace Layout */}
      <main className="max-w-7xl mx-auto px-4 py-6 sm:px-6 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* --- LEFT HAND: MAP & SEED GRID (7 Cols) --- */}
        <div id="recreation-directory" className="lg:col-span-7 flex flex-col gap-6">
          
          {/* Preset Visual Vibes Ribbon */}
          <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-sm shadow-slate-100/55">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
              What are you in the mood for today?
            </h2>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => handleChatSubmit("Suggest popular local recreation activities. I feel a bit bored right now.")}
                className="text-xs px-2.5 py-1 rounded-full border border-slate-200 bg-white hover:bg-emerald-50 text-slate-700 font-semibold hover:border-emerald-500 transition-all flex items-center gap-1"
              >
                🥱 I'm bored
              </button>
              <button
                onClick={() => handleChatSubmit("Recommend romantic Abuja places for a perfect couples date idea night.")}
                className="text-xs px-2.5 py-1 rounded-full border border-slate-200 bg-white hover:bg-emerald-50 text-slate-700 font-semibold hover:border-emerald-500 transition-all flex items-center gap-1"
              >
                🕯️ Date night
              </button>
              <button
                onClick={() => handleChatSubmit("Suggest fun family outing places and kid attractions in Abuja FCT.")}
                className="text-xs px-2.5 py-1 rounded-full border border-slate-200 bg-white hover:bg-emerald-50 text-slate-700 font-semibold hover:border-emerald-500 transition-all flex items-center gap-1"
              >
                👨‍👩‍👧 Family weekend
              </button>
              <button
                onClick={() => handleChatSubmit("Show me cheap recreation activities or free outdoor parks in Abuja.")}
                className="text-xs px-2.5 py-1 rounded-full border border-slate-200 bg-white hover:bg-emerald-50 text-slate-700 font-semibold hover:border-emerald-500 transition-all flex items-center gap-1"
              >
                🪙 Budget
              </button>
              <button
                onClick={() => handleChatSubmit("I am looking for luxury, premium recreation experiences and retreats in Abuja.")}
                className="text-xs px-2.5 py-1 rounded-full border border-slate-200 bg-white hover:bg-emerald-50 text-slate-700 font-semibold hover:border-emerald-500 transition-all flex items-center gap-1"
              >
                ✨ Luxury
              </button>
              <button
                onClick={() => handleChatSubmit("Focus on parks, gardens, nature trails and outdoor things to do in Abuja.")}
                className="text-xs px-2.5 py-1 rounded-full border border-slate-200 bg-white hover:bg-emerald-50 text-slate-700 font-semibold hover:border-emerald-500 transition-all flex items-center gap-1"
              >
                🌲 Outdoors
              </button>
              <button
                onClick={() => handleChatSubmit("What premium nightlife spots, lounges, or evening social events are active in FCT?")}
                className="text-xs px-2.5 py-1 rounded-full border border-slate-200 bg-white hover:bg-emerald-50 text-slate-700 font-semibold hover:border-emerald-500 transition-all flex items-center gap-1"
              >
                🍹 Nightlife
            </button>
          </div>
        </div>

        {/* Interactive Abuja Tactile Map Component */}
        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-sm relative overflow-hidden shadow-slate-100/50">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Map className="w-5 h-5 text-emerald-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-800">Visual FCT Radar Mesh</h3>
                  <p className="text-[10px] text-slate-400">Live coordinates plotted in real-time space</p>
                </div>
              </div>
              <span className="text-[10px] font-mono bg-slate-50 border border-slate-200 rounded px-2 py-0.5 text-slate-600">
                Lat: {currentArea.coords.latitude.toFixed(4)}°N, Lng: {currentArea.coords.longitude.toFixed(4)}°E
              </span>
            </div>

            {/* Stylized SVG Map Design */}
            <div className="relative border border-slate-800 rounded-xl bg-slate-950 p-3 flex justify-center items-center">
              
              {/* Context Area Guidelines */}
              <div className="absolute top-3 left-4 text-[9px] font-mono text-slate-500 flex flex-col">
                <span>[NORTH] MAITAMA BOUNDS</span>
                <span>[WEST] GWARINPA / JABI</span>
              </div>
              <div className="absolute bottom-3 right-4 text-[9px] font-mono text-slate-500 flex flex-col text-right">
                <span>ASOKORO EMBASSY HILLS [EAST]</span>
                <span>KUJE RANCH VALLEYS [SOUTHWEST]</span>
              </div>

              <svg 
                viewBox={`0 0 ${mapWidth} ${mapHeight}`} 
                className="w-full h-auto max-h-[300px] select-none"
              >
                {/* District Zone Outline Circles (Simulated stylized layout of Abuja) */}
                <circle cx={toXY(9.0882, 7.4984).x} cy={toXY(9.0882, 7.4984).y} r="45" className="fill-stone-800/20 stroke-stone-700/40 stroke-dasharray-2 stroke-1" />
                <text x={toXY(9.0882, 7.4984).x - 22} y={toXY(9.0882, 7.4984).y - 12} className="fill-slate-500 text-[9px] font-mono font-medium">Maitama</text>

                <circle cx={toXY(9.0775, 7.4795).x} cy={toXY(9.0775, 7.4795).y} r="42" className="fill-stone-800/20 stroke-stone-700/40 stroke-dasharray-2 stroke-1" />
                <text x={toXY(9.0775, 7.4795).x - 20} y={toXY(9.0775, 7.4795).y + 16} className="fill-slate-500 text-[9px] font-mono font-medium">Wuse II</text>

                <circle cx={toXY(9.0722, 7.4261).x} cy={toXY(9.0722, 7.4261).y} r="48" className="fill-stone-800/20 stroke-stone-700/40 stroke-dasharray-2 stroke-1" />
                <text x={toXY(9.0740, 7.4248).x - 14} y={toXY(9.0740, 7.4248).y + 20} className="fill-slate-500 text-[9px] font-mono font-medium">Jabi Lake</text>

                <circle cx={toXY(9.0435, 7.5188).x} cy={toXY(9.0435, 7.5188).y} r="50" className="fill-stone-800/20 stroke-stone-700/40 stroke-dasharray-2 stroke-1" />
                <text x={toXY(9.0435, 7.5188).x - 18} y={toXY(9.0435, 7.5188).y - 20} className="fill-slate-500 text-[9px] font-mono font-medium">Asokoro</text>

                <circle cx={toXY(9.0556, 7.4891).x} cy={toXY(9.0556, 7.4891).y} r="35" className="fill-stone-800/20 stroke-stone-700/40 stroke-dasharray-2 stroke-1" />
                <text x={toXY(9.0556, 7.4891).x - 12} y={toXY(9.0556, 7.4891).y} className="fill-slate-400 text-[9px] font-mono font-semibold">CBD</text>

                {/* Road connection grids (styling background) */}
                <path d={`M ${toXY(9.0882, 7.4984).x} ${toXY(9.0882, 7.4984).y} L ${toXY(9.0556, 7.4891).x} ${toXY(9.0556, 7.4891).y} L ${toXY(9.0435, 7.5188).x} ${toXY(9.0435, 7.5188).y}`} className="stroke-slate-800 stroke-1 fill-none" />
                <path d={`M ${toXY(9.0740, 7.4248).x} ${toXY(9.0740, 7.4248).y} L ${toXY(9.0775, 7.4795).x} ${toXY(9.0775, 7.4795).y} L ${toXY(9.0556, 7.4891).x} ${toXY(9.0556, 7.4891).y}`} className="stroke-slate-800 stroke-1 fill-none" />

                {/* Plot pre-seeded locations */}
                {ABUJA_RECREATION_SPOTS.map((spot) => {
                  const { x, y } = toXY(spot.coords.latitude, spot.coords.longitude);
                  const isSelected = selectedSpot?.id === spot.id;
                  const theme = getCategoryTheme(spot.category);
                  
                  return (
                    <g 
                      key={spot.id} 
                      className="cursor-pointer group"
                      onClick={() => setSelectedSpot(spot)}
                    >
                      <circle 
                        cx={x} 
                        cy={y} 
                        r={isSelected ? "9" : "5.5"} 
                        className={`${theme.marker} transition-all duration-200 group-hover:r-[9]`} 
                      />
                      {isSelected && (
                        <circle 
                          cx={x} 
                          cy={y} 
                          r="16" 
                          className="stroke-emerald-400/40 fill-none animate-ping duration-1000"
                        />
                      )}
                      
                      {/* Hover / Tooltip tag on map */}
                      <g className="opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-200">
                        <rect 
                          x={x + 10} 
                          y={y - 12} 
                          width="110" 
                          height="24" 
                          rx="4" 
                          className="fill-slate-900 stroke-slate-700/80 stroke-1"
                        />
                        <text 
                          x={x + 16} 
                          y={y + 3} 
                          className="fill-white font-sans text-[10px] font-semibold"
                        >
                          {spot.name.length > 15 ? `${spot.name.slice(0, 13)}..` : spot.name}
                        </text>
                      </g>
                    </g>
                  );
                })}

                {/* Plot active User virtual location */}
                {currentArea && (
                  <g>
                    {/* Blinking locator base ring */}
                    <circle 
                      cx={toXY(currentArea.coords.latitude, currentArea.coords.longitude).x} 
                      cy={toXY(currentArea.coords.latitude, currentArea.coords.longitude).y} 
                      r="18" 
                      className="stroke-emerald-400 fill-emerald-500/10 fill-none animate-pulse"
                    />
                    <circle 
                      cx={toXY(currentArea.coords.latitude, currentArea.coords.longitude).x} 
                      cy={toXY(currentArea.coords.latitude, currentArea.coords.longitude).y} 
                      r="6" 
                      className="fill-emerald-400 stroke-black stroke-2"
                    />
                    <text 
                      x={toXY(currentArea.coords.latitude, currentArea.coords.longitude).x - 15} 
                      y={toXY(currentArea.coords.latitude, currentArea.coords.longitude).y - 20} 
                      className="fill-emerald-400 font-mono text-[9px] font-bold"
                    >
                      [YOU HERE]
                    </text>
                  </g>
                )}
              </svg>
            </div>
          </div>

          {/* Catalog Exploratory Block */}
          <div className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-sm shadow-slate-100/50">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-800">Curated FCT Directory</h2>
                <p className="text-xs text-slate-400">
                  Showing {processedSpots.length} recreational opportunities matching your query
                </p>
              </div>

              {/* Sorting triggers */}
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 bg-slate-50 p-1 rounded-lg border border-slate-250/60">
                <span className="pl-1 text-slate-400 text-[10px] font-mono">[SORT]</span>
                <button
                  onClick={() => setSortBy("distance")}
                  className={`px-2 py-0.5 rounded text-[11px] transition-all ${sortBy === "distance" ? "bg-white text-emerald-800 shadow-sm border border-slate-200/80 font-bold" : "hover:text-slate-900 hover:bg-slate-100 font-semibold"}`}
                >
                  Proximity
                </button>
                <button
                  onClick={() => setSortBy("rating")}
                  className={`px-2 py-0.5 rounded text-[11px] transition-all ${sortBy === "rating" ? "bg-white text-emerald-800 shadow-sm border border-slate-200/80 font-bold" : "hover:text-slate-900 hover:bg-slate-100 font-semibold"}`}
                >
                  Rating
                </button>
                <button
                  onClick={() => setSortBy("alphabetical")}
                  className={`px-2 py-0.5 rounded text-[11px] transition-all ${sortBy === "alphabetical" ? "bg-white text-emerald-800 shadow-sm border border-slate-200/80 font-bold" : "hover:text-slate-900 hover:bg-slate-100 font-semibold"}`}
                >
                  Name
                </button>
              </div>
            </div>

            {/* Filter controls panel */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5 p-3 rounded-lg bg-slate-50 border border-slate-200">
              {/* Category selector */}
              <div className="flex flex-col gap-1">
                <label htmlFor="filter-category" className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Category Filter
                </label>
                <select
                  id="filter-category"
                  value={filters.category}
                  onChange={(e) => setFilters({ ...filters, category: e.target.value })}
                  className="bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-slate-700 outline-none focus:ring-1 focus:ring-emerald-500 font-medium cursor-pointer"
                >
                  <option value="All">All Categories ({ABUJA_RECREATION_SPOTS.length})</option>
                  {Object.values(RecreationCategory).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Area selector */}
              <div className="flex flex-col gap-1">
                <label htmlFor="filter-area" className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Neighborhood Area
                </label>
                <select
                  id="filter-area"
                  value={filters.area}
                  onChange={(e) => setFilters({ ...filters, area: e.target.value })}
                  className="bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-slate-700 outline-none focus:ring-1 focus:ring-emerald-500 font-medium cursor-pointer"
                >
                  <option value="All">All Neighborhoods</option>
                  <option value="Maitama">Maitama</option>
                  <option value="Wuse II">Wuse II</option>
                  <option value="Central Business District">CBD / Central Area</option>
                  <option value="Jabi">Jabi</option>
                  <option value="Asokoro">Asokoro</option>
                  <option value="Gwarinpa">Gwarinpa</option>
                  <option value="Kuje">Kuje</option>
                </select>
              </div>

              {/* Cost levels */}
              <div className="flex flex-col gap-1">
                <label htmlFor="filter-cost" className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Budget / Cost level
                </label>
                <select
                  id="filter-cost"
                  value={filters.costLevel}
                  onChange={(e) => setFilters({ ...filters, costLevel: e.target.value })}
                  className="bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-slate-700 outline-none focus:ring-1 focus:ring-emerald-500 font-medium cursor-pointer"
                >
                  <option value="All">Any Pricing</option>
                  {Object.values(CostLevel).map((cost) => (
                    <option key={cost} value={cost}>
                      {cost}
                    </option>
                  ))}
                </select>
              </div>

              {/* Keyword text search */}
              <div className="sm:col-span-3 flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5 focus-within:ring-1 focus-within:ring-emerald-500 focus-within:border-emerald-500 shadow-sm">
                <Search className="w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Keywords search (e.g. go-karting, art, lions, hiking, sunset...)"
                  value={filters.searchQuery}
                  onChange={(e) => setFilters({ ...filters, searchQuery: e.target.value })}
                  className="w-full bg-transparent text-xs text-slate-800 border-none outline-none focus:ring-0"
                />
              </div>
            </div>

            {/* Rendered Spot Directory Cards List */}
            {processedSpots.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-stone-400 border border-dashed border-stone-200 rounded-2xl">
                <Compass className="w-10 h-10 stroke-[1.2] mb-3 text-stone-300 animate-spin" />
                <p className="text-sm font-semibold">No matches found within Abuja FCT</p>
                <p className="text-xs">Try adjusting your filters or search keywords.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[500px] overflow-y-auto pr-1">
                {processedSpots.map((spot) => {
                  const theme = getCategoryTheme(spot.category);
                  const isSpotlight = selectedSpot?.id === spot.id;
                  
                  return (
                    <div
                      key={spot.id}
                      onClick={() => setSelectedSpot(spot)}
                      className={`group relative p-4 rounded-xl border transition-all duration-200 cursor-pointer flex flex-col justify-between ${
                        isSpotlight 
                          ? "bg-slate-900 text-white border-slate-950 shadow-md ring-2 ring-emerald-500/40" 
                          : "bg-white hover:bg-slate-50/70 text-slate-900 border-slate-200 hover:shadow-sm"
                      }`}
                    >
                      <div>
                        {/* Tags block */}
                        <div className="flex items-center justify-between mb-3">
                          <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${theme.bg}`}>
                            {spot.category}
                          </span>
                          
                          {/* Distance Badge */}
                          <span className="font-mono text-[10px] bg-emerald-50/90 text-emerald-850 border border-emerald-150 font-bold px-2 py-0.5 rounded flex items-center gap-1 shadow-xs">
                            <Navigation className="w-2.5 h-2.5 fill-emerald-700 shrink-0" />
                            {spot.distance} km
                          </span>
                        </div>

                        {/* Spot header parameters */}
                        <h4 className={`font-bold text-sm leading-snug tracking-tight mb-1 transition-colors ${
                          isSpotlight ? "text-white group-hover:text-emerald-400" : "text-slate-800 group-hover:text-emerald-600"
                        }`}>
                          {spot.name}
                        </h4>
                        
                        <p className={`text-[11px] mb-2 font-semibold ${isSpotlight ? "text-slate-400" : "text-slate-500"}`}>
                          📍 {spot.area} • Abuja
                        </p>

                        <p className={`text-xs line-clamp-2 leading-relaxed ${isSpotlight ? "text-slate-300" : "text-slate-600"}`}>
                          {spot.description}
                        </p>
                      </div>

                      {/* Spark line rating block */}
                      <div className="mt-4 pt-3 border-t border-slate-100/10 flex items-center justify-between">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                          spot.costLevel === CostLevel.FREE 
                            ? "bg-slate-55 border-slate-200/60 text-slate-800" 
                            : "bg-emerald-50/80 border-emerald-100 text-emerald-900"
                        }`}>
                          Cost: {spot.costLevel}
                        </span>

                        <div className="flex items-center gap-1 text-[11px]">
                          <span className="text-amber-450 font-bold font-sans">★</span>
                          <span className="font-bold">{spot.rating}</span>
                          <span className="text-slate-400">({spot.ratingCount})</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>


        {/* --- RIGHT HAND: CONCIERGE & SPOT SPOTLIGHT (5 Cols) --- */}
        <div className="lg:col-span-5 flex flex-col gap-6">

          {/* ACTIVE SPOTLIGHT SPOT CARD COMPONENT */}
          {selectedSpot && (
            <div id="spotlight-card" className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-sm animate-fadeIn relative overflow-hidden shadow-slate-100/50">
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-emerald-100/40 to-transparent rounded-bl-full pointer-events-none" />
              <div className="absolute top-4 right-4 flex gap-1.5">
                <span className="text-[10px] font-bold bg-emerald-50 border border-emerald-150 text-emerald-800 rounded px-2 py-0.5 shadow-xs">
                  ⭐ Top Rated Spot
                </span>
              </div>

              <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border inline-block mb-2.5 ${getCategoryTheme(selectedSpot.category).bg}`}>
                {selectedSpot.category}
              </span>

              <h2 className="text-xl font-bold text-slate-900 tracking-tight mb-1">
                {selectedSpot.name}
              </h2>
              
              <p className="text-xs text-slate-500 font-semibold mb-3 flex items-center gap-1">
                📍 Area: {selectedSpot.area}, Federal Capital Territory, Abuja
              </p>

              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200/60 mb-3 text-xs text-slate-700 leading-relaxed">
                <p className="font-bold text-slate-800 mb-0.5">Description:</p>
                {selectedSpot.description}
              </div>

              {/* Specific Rec parameters */}
              <div className="grid grid-cols-2 gap-2 mb-3">
                
                <div className="bg-slate-50 p-2 rounded-lg border border-slate-150 flex flex-col gap-0.5">
                  <span className="text-[9px] text-slate-400 uppercase font-bold">Cost Level</span>
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1">
                    <DollarSign className="w-3.5 h-3.5 text-emerald-600 font-bold" />
                    {selectedSpot.costLevel}
                  </span>
                </div>

                <div className="bg-slate-50 p-2 rounded-lg border border-slate-150 flex flex-col gap-0.5">
                  <span className="text-[9px] text-slate-400 uppercase font-bold">Current Distance</span>
                  <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                    <Navigation className="w-3.5 h-3.5 fill-emerald-700" />
                    {calculateDistance(currentArea.coords.latitude, currentArea.coords.longitude, selectedSpot.coords.latitude, selectedSpot.coords.longitude)} km
                  </span>
                </div>

                <div className="bg-slate-50 p-2 rounded-lg border border-slate-150 flex flex-col gap-0.5">
                  <span className="text-[9px] text-slate-400 uppercase font-bold">Best Time to Visit</span>
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    {selectedSpot.bestTime}
                  </span>
                </div>

                <div className="bg-slate-50 p-2 rounded-lg border border-slate-150 flex flex-col gap-0.5">
                  <span className="text-[9px] text-slate-400 uppercase font-bold">Safety Level</span>
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                    Secure
                  </span>
                </div>

              </div>

              {/* Suitable For */}
              <div className="mb-3.5">
                <span className="text-[10px] text-slate-400 uppercase font-bold block mb-1">Suitable For:</span>
                <div className="flex flex-wrap gap-1">
                  {selectedSpot.suitableFor.map((audience) => (
                    <span key={audience} className="text-[11px] font-bold bg-slate-50 border border-slate-200 text-slate-700 px-2 py-0.5 rounded-full">
                      👥 {audience}
                    </span>
                  ))}
                </div>
              </div>

              {/* Safety Requirements */}
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex gap-2">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-[11px] text-amber-900 leading-relaxed">
                  <p className="font-bold">Security & Availability Advisory</p>
                  <p className="mb-0.5">{selectedSpot.safetyStatus}</p>
                  <p className="italic font-medium text-[10px]">Please confirm operating status and opening hours before your journey.</p>
                </div>
              </div>

            </div>
          )}

          {/* AI CHAT CONCIERGE CABIN */}
          <div id="ai-concierge-room" className="bg-slate-900 text-slate-100 rounded-xl p-4 border border-slate-950 shadow-md flex-1 flex flex-col h-[520px]">
            
            {/* Concierge visual identity */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center text-slate-950">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-widest text-emerald-400">Abuja AI Companion</h3>
                  <p className="text-[10px] text-slate-400 font-semibold">Strictly filtered to Abuja FCT boundary limits</p>
                </div>
              </div>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            </div>

            {/* Conversation message stream */}
            <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 scrollbar mb-3 max-h-[340px]">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col max-w-[85%] ${msg.role === "user" ? "ml-auto items-end" : "mr-auto items-start"}`}
                >
                  <div
                    className={`p-2.5 rounded-xl text-xs leading-relaxed ${
                      msg.role === "user"
                        ? "bg-emerald-600 text-white rounded-br-none"
                        : "bg-slate-800 text-slate-100 rounded-bl-none border border-slate-750"
                    }`}
                  >
                    {/* Render text with simple lines spacing */}
                    <div className="whitespace-pre-wrap select-text selection:bg-emerald-150 selection:text-black">
                      {msg.text}
                    </div>

                    {/* Auto rendering attached location suggestions */}
                    {msg.suggestedSpots && (
                      <div className="mt-2.5 pt-2.5 border-t border-slate-700/80 space-y-1.5">
                        <p className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">
                          📍 Curated FCT Spots Mentioned:
                        </p>
                        {msg.suggestedSpots.map((spot) => (
                          <button
                            key={spot.id}
                            onClick={() => setSelectedSpot(spot)}
                            className="w-full text-left bg-slate-900 hover:bg-slate-950 p-2 rounded-lg text-[11px] border border-slate-800 text-slate-250 flex items-center justify-between group transition-all"
                          >
                            <div>
                              <span className="font-bold group-hover:text-emerald-400">{spot.name}</span>
                              <span className="block text-[9px] text-slate-500">{spot.area} • Cost: {spot.costLevel}</span>
                            </div>
                            <ChevronRight className="w-3 text-slate-500 group-hover:text-emerald-400" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="text-[9px] text-slate-500 font-mono mt-1 px-1">
                    {msg.timestamp}
                  </span>
                </div>
              ))}

              {isTyping && (
                <div className="flex items-center gap-1.5 text-xs text-slate-400 bg-slate-800/40 p-2.5 rounded-lg max-w-[130px]">
                  <Compass className="w-3.5 h-3.5 animate-spin text-emerald-500" />
                  <span>AI Thinking...</span>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>

            {/* Suggestions inputs panel for easy interaction */}
            <div className="flex items-center gap-1.5 bg-slate-800/80 p-1.5 rounded-lg border border-slate-750 mb-2.5 overflow-x-auto shrink-0">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider pl-1 shrink-0">Vibe:</span>
              <button
                onClick={() => handleChatSubmit("Recommend best outdoor hiking trails and picnic setups in FCT.")}
                className="text-[10px] bg-slate-950 border border-slate-800 hover:border-slate-700 px-2 py-0.5 rounded text-slate-350 transition-all shrink-0 font-medium"
              >
                🥾 Hiking
              </button>
              <button
                onClick={() => handleChatSubmit("What locations inside Abuja are suitable for a family outing with kids?")}
                className="text-[10px] bg-slate-950 border border-slate-800 hover:border-slate-700 px-2 py-0.5 rounded text-slate-350 transition-all shrink-0 font-medium"
              >
                🦁 Kids
              </button>
              <button
                onClick={() => handleChatSubmit("Are there any places outside Abuja FCT you recommend?")}
                className="text-[10px] bg-slate-950 border border-slate-800 hover:border-slate-700 px-2 py-0.5 rounded text-slate-350 transition-all shrink-0 font-medium"
              >
                🗺️ Out of FCT limit
              </button>
            </div>

            {/* Input submission box */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleChatSubmit();
              }}
              className="flex items-center gap-2 bg-slate-950 p-1.5 rounded-lg border border-slate-800/70 shrink-0"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask about sights, parks or restaurants..."
                className="flex-1 bg-transparent px-2 text-xs border-none outline-none focus:ring-0 text-slate-100 placeholder-slate-500"
              />
              <button
                type="submit"
                className="p-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white transition-all"
              >
                <Send className="w-3.5 h-3.5 text-white" />
              </button>
            </form>

          </div>

        </div>

      </main>

      {/* Persistent footer detailing guidelines */}
      <footer className="bg-white border-t border-slate-250 mt-12 py-5 text-center text-slate-400 text-xs shadow-inner">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p>© 2026 Abuja Recreation Finder (FCT, Nigeria).</p>
          <div className="flex justify-center gap-4 text-[10px] font-bold text-slate-500 font-sans">
            <span>Verified FCT Records</span>
            <span>•</span>
            <span>Verify timings & conditions before visiting</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
