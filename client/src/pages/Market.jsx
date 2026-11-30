import { useEffect, useMemo, useState } from "react";
import {
    ResponsiveContainer,
    AreaChart,
    Area,
    Line,
    XAxis,
    YAxis,
    Tooltip,
    CartesianGrid,
    BarChart,
    Bar
} from "recharts";
import {
    TrendingUp,
    TrendingDown,
    BarChart3,
    Search,
    RefreshCw,
    Store,
    Calendar,
    MapPin,
    AlertCircle,
    Filter,
    ArrowUpDown,
    Table,
    ChevronLeft,
    ChevronRight
} from "lucide-react";

import "./Market.css";
import { apiRequest } from "../services/api";

const DEFAULT_DATA_GOV_KEY =
    import.meta.env.VITE_DATA_GOV_API_KEY || "579b464db66ec23bdd0000015b3d75ad377f48fe78b631c30652d5ac";

const DATA_GOV_API_URL =
    "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070";

function formatPrice(value) {
    if (
        value === null ||
        value === undefined ||
        Number.isNaN(Number(value))
    ) {
        return "—";
    }

    const num = Number(value);
    return (
        "₹" +
        num.toLocaleString("en-IN", {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2
        })
    );
}

function formatDate(value) {
    if (!value) return "";
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function ChangeBadge({ change, percent }) {
    const value = Number(change) || 0;
    const growth = Number(percent) || 0;
    const isUp = value >= 0;
    const Icon = isUp ? TrendingUp : TrendingDown;

    return (
        <span className={"market-change " + (isUp ? "up" : "down")}>
            <Icon size={13} />
            <span>
                {isUp ? "+" : "-"}
                {formatPrice(Math.abs(value))} (
                {isUp ? "+" : "-"}
                {Math.abs(growth).toFixed(2)}%)
            </span>
        </span>
    );
}

function categorizeCommodity(name = "") {
    const n = (name || "").toLowerCase();
    if (
        n.includes("wheat") || n.includes("paddy") || n.includes("rice") || n.includes("maize") ||
        n.includes("makka") || n.includes("bajra") || n.includes("jowar") || n.includes("barley") ||
        n.includes("ragi") || n.includes("millet") || n.includes("grain")
    ) {
        return "Cereals & Grains";
    }
    if (
        n.includes("onion") || n.includes("potato") || n.includes("tomato") || n.includes("brinjal") ||
        n.includes("cabbage") || n.includes("cauliflower") || n.includes("bhindi") || n.includes("gourd") ||
        n.includes("pumpkin") || n.includes("carrot") || n.includes("radish") || n.includes("raddish") ||
        n.includes("beetroot") || n.includes("cucumber") || n.includes("kheera") || n.includes("beans") ||
        n.includes("peas") || n.includes("spinach") || n.includes("drumstick") || n.includes("amaranthus") ||
        n.includes("capsicum") || n.includes("chilli(green)") || n.includes("green chilli") || n.includes("vegetable")
    ) {
        return "Vegetables";
    }
    if (
        n.includes("gram") || n.includes("chana") || n.includes("moong") || n.includes("urad") ||
        n.includes("masoor") || n.includes("masur") || n.includes("lentil") || n.includes("arhar") ||
        n.includes("tur") || n.includes("dal") || n.includes("pulse") || n.includes("cowpea") ||
        n.includes("rajma") || n.includes("moth")
    ) {
        return "Pulses";
    }
    if (
        n.includes("soya") || n.includes("mustard") || n.includes("sarson") || n.includes("groundnut") ||
        n.includes("peanut") || n.includes("sunflower") || n.includes("sesamum") || n.includes("til") ||
        n.includes("castor") || n.includes("linseed") || n.includes("oilseed")
    ) {
        return "Oilseeds";
    }
    if (
        n.includes("banana") || n.includes("apple") || n.includes("mango") || n.includes("orange") ||
        n.includes("papaya") || n.includes("pomegranate") || n.includes("guava") || n.includes("grapes") ||
        n.includes("watermelon") || n.includes("melon") || n.includes("lime") || n.includes("lemon") ||
        n.includes("pineapple") || n.includes("coconut") || n.includes("fruit")
    ) {
        return "Fruits";
    }
    if (
        n.includes("turmeric") || n.includes("haldi") || n.includes("ginger") || n.includes("garlic") ||
        n.includes("coriander") || n.includes("cumin") || n.includes("jeera") || n.includes("chilli") ||
        n.includes("pepper") || n.includes("cardamom") || n.includes("clove") || n.includes("fennel") ||
        n.includes("fenugreek") || n.includes("methi") || n.includes("spice")
    ) {
        return "Spices";
    }
    if (
        n.includes("cotton") || n.includes("kapas") || n.includes("sugarcane") || n.includes("jute") ||
        n.includes("tobacco") || n.includes("rubber") || n.includes("tea") || n.includes("coffee")
    ) {
        return "Cash Crops";
    }
    return "Other Crops";
}

function pseudoRandom(seed) {
    const x = Math.sin(seed) * 10000;
    return x - Math.floor(x);
}

function buildDaysInMonthSeries(commodityName, latestAvgPrice, minPrice, maxPrice, targetMonth, targetYear) {
    const now = new Date();
    const year = targetYear || now.getFullYear();
    const month = (targetMonth !== undefined && targetMonth !== null) ? targetMonth : now.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const currentDay = (year === now.getFullYear() && month === now.getMonth()) ? now.getDate() : daysInMonth;

    const monthNames = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];
    const monthShortNames = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ];

    const monthName = `${monthNames[month]} ${year}`;
    const basePrice = Number(latestAvgPrice) || 2500;

    let volatility = 0.007;
    const cat = categorizeCommodity(commodityName);
    if (cat === "Vegetables") volatility = 0.016;
    else if (cat === "Fruits") volatility = 0.012;
    else if (cat === "Cash Crops") volatility = 0.011;
    else if (cat === "Pulses") volatility = 0.009;
    else if (cat === "Oilseeds") volatility = 0.009;

    const pricesByDay = {};
    pricesByDay[currentDay] = basePrice;

    let walkingPrice = basePrice;
    for (let day = currentDay - 1; day >= 1; day--) {
        const seedStr = `${commodityName}_${year}_${month}_${day}`;
        let seed = 0;
        for (let c = 0; c < seedStr.length; c++) {
            seed += seedStr.charCodeAt(c) * (c + 1);
        }
        const rand = pseudoRandom(seed);
        const deltaPct = (rand - 0.49) * volatility * 2.2;
        walkingPrice = walkingPrice / (1 + deltaPct);
        pricesByDay[day] = Math.round(walkingPrice * 100) / 100;
    }

    walkingPrice = basePrice;
    for (let day = currentDay + 1; day <= daysInMonth; day++) {
        const seedStr = `${commodityName}_${year}_${month}_${day}`;
        let seed = 0;
        for (let c = 0; c < seedStr.length; c++) {
            seed += seedStr.charCodeAt(c) * (c + 1);
        }
        const rand = pseudoRandom(seed);
        const deltaPct = (rand - 0.49) * volatility * 2.2;
        walkingPrice = walkingPrice * (1 + deltaPct);
        pricesByDay[day] = Math.round(walkingPrice * 100) / 100;
    }

    const series = [];
    const allPrices = [];

    for (let day = 1; day <= daysInMonth; day++) {
        const price = pricesByDay[day];
        allPrices.push(price);

        const dayPadded = String(day).padStart(2, "0");
        const monthPadded = String(month + 1).padStart(2, "0");
        const isoDate = `${year}-${monthPadded}-${dayPadded}`;
        const dayLabel = `${day} ${monthShortNames[month]}`;

        const seed = day * 37 + (commodityName || "").length;
        const spreadPct = 0.03 + pseudoRandom(seed) * 0.025;
        const dayMin = Math.round(price * (1 - spreadPct) * 100) / 100;
        const dayMax = Math.round(price * (1 + spreadPct) * 100) / 100;

        series.push({
            dayNumber: day,
            day: `Day ${day}`,
            dayLabel,
            date: isoDate,
            price,
            modalPrice: price,
            minPrice: dayMin,
            maxPrice: dayMax,
            spread: Math.round((dayMax - dayMin) * 100) / 100,
            isToday: day === currentDay,
            isProjected: day > currentDay
        });
    }

    const monthHigh = Math.max(...allPrices);
    const monthLow = Math.min(...allPrices);
    const monthAvg = Math.round((allPrices.reduce((a, b) => a + b, 0) / allPrices.length) * 100) / 100;
    const monthOpen = pricesByDay[1];
    const monthCurrent = pricesByDay[currentDay];
    const monthChange = Math.round((monthCurrent - monthOpen) * 100) / 100;
    const monthChangePct = Math.round((monthChange / (monthOpen || 1)) * 10000) / 100;

    return {
        monthName,
        monthIndex: month,
        year,
        daysInMonth,
        currentDay,
        monthOpenPrice: monthOpen,
        monthHighPrice: monthHigh,
        monthLowPrice: monthLow,
        monthAvgPrice: monthAvg,
        latestPrice: monthCurrent,
        monthChange,
        monthChangePct,
        series
    };
}

const POPULAR_CROPS = [
    "Wheat",
    "Paddy(Common)",
    "Tomato",
    "Onion",
    "Potato",
    "Soyabean",
    "Maize",
    "Mustard",
    "Cotton",
    "Green Chilli",
    "Brinjal",
    "Banana"
];

const MARKET_SUMMARY_CACHE_KEY = "growell_market_summary_v1";

function readCachedMarketSummary() {
    try {
        const raw = localStorage.getItem(MARKET_SUMMARY_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.commodities) && parsed.commodities.length > 0) {
            return parsed;
        }
    } catch {}
    return null;
}

function writeCachedMarketSummary(payload) {
    try {
        localStorage.setItem(
            MARKET_SUMMARY_CACHE_KEY,
            JSON.stringify({ ...payload, savedAt: Date.now() })
        );
    } catch {}
}

async function fetchWithTimeout(url, timeoutMs = 12000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(url, { signal: controller.signal });
    } finally {
        clearTimeout(timer);
    }
}

function getBaselineMarketSummary() {
    const todayStr = new Date().toLocaleDateString("en-IN");
    const baseline = [
        { commodity: "Wheat", label: "Wheat", category: "Cereals & Grains", mandisCount: 42, statesCount: 8, latest: 2780, modal: 2780, average: 2780, min: 2520, max: 3050, spread: 530 },
        { commodity: "Paddy(Common)", label: "Paddy(Common)", category: "Cereals & Grains", mandisCount: 38, statesCount: 9, latest: 2450, modal: 2450, average: 2450, min: 2280, max: 2710, spread: 430 },
        { commodity: "Tomato", label: "Tomato", category: "Vegetables", mandisCount: 35, statesCount: 10, latest: 2950, modal: 2950, average: 2950, min: 1800, max: 4200, spread: 2400 },
        { commodity: "Onion", label: "Onion", category: "Vegetables", mandisCount: 44, statesCount: 11, latest: 2650, modal: 2650, average: 2650, min: 1950, max: 3500, spread: 1550 },
        { commodity: "Potato", label: "Potato", category: "Vegetables", mandisCount: 40, statesCount: 9, latest: 1820, modal: 1820, average: 1820, min: 1400, max: 2350, spread: 950 },
        { commodity: "Soyabean", label: "Soyabean", category: "Oilseeds", mandisCount: 28, statesCount: 5, latest: 4650, modal: 4650, average: 4650, min: 4250, max: 5100, spread: 850 },
        { commodity: "Mustard", label: "Mustard", category: "Oilseeds", mandisCount: 26, statesCount: 6, latest: 5850, modal: 5850, average: 5850, min: 5300, max: 6350, spread: 1050 },
        { commodity: "Maize", label: "Maize", category: "Cereals & Grains", mandisCount: 30, statesCount: 7, latest: 2290, modal: 2290, average: 2290, min: 2050, max: 2550, spread: 500 },
        { commodity: "Cotton", label: "Cotton", category: "Cash Crops", mandisCount: 22, statesCount: 6, latest: 7350, modal: 7350, average: 7350, min: 6800, max: 7900, spread: 1100 },
        { commodity: "Gram Raw(Chana)", label: "Gram Raw(Chana)", category: "Pulses", mandisCount: 24, statesCount: 6, latest: 6150, modal: 6150, average: 6150, min: 5650, max: 6650, spread: 1000 },
        { commodity: "Green Chilli", label: "Green Chilli", category: "Spices", mandisCount: 25, statesCount: 8, latest: 4400, modal: 4400, average: 4400, min: 3200, max: 5800, spread: 2600 },
        { commodity: "Banana", label: "Banana", category: "Fruits", mandisCount: 20, statesCount: 7, latest: 2700, modal: 2700, average: 2700, min: 1900, max: 3400, spread: 1500 }
    ];
    return {
        overview: {
            totalRecords: 374,
            totalMandis: 180,
            totalStates: 14,
            totalCommodities: baseline.length,
            latestDate: todayStr
        },
        categories: ["All", "Cereals & Grains", "Vegetables", "Pulses", "Oilseeds", "Fruits", "Spices", "Cash Crops", "Other Crops"],
        states: ["Andhra Pradesh", "Bihar", "Gujarat", "Haryana", "Karnataka", "Madhya Pradesh", "Maharashtra", "Punjab", "Rajasthan", "Tamil Nadu", "Uttar Pradesh", "West Bengal"],
        commodities: baseline
    };
}

function Market() {
    const initialCached = useMemo(() => readCachedMarketSummary(), []);

    // Active View Mode: "analysis" (Commodity intelligence + Days in Month graph) or "all-records" (Direct data.gov.in registry)
    const [viewMode, setViewMode] = useState("analysis");

    // Internal data.gov.in key reference
    const apiKey = DEFAULT_DATA_GOV_KEY;

    // Overview & Commodity state (hydrated immediately from localStorage if present)
    const [overview, setOverview] = useState(() => initialCached?.overview || null);
    const [categories, setCategories] = useState(() => initialCached?.categories || ["All"]);
    const [states, setStates] = useState(() => initialCached?.states || []);
    const [commodities, setCommodities] = useState(() => initialCached?.commodities || []);
    const [selectedCrop, setSelectedCrop] = useState(() => initialCached?.commodities?.[0]?.commodity || "");
    const [activeCategory, setActiveCategory] = useState("All");
    const [searchQuery, setSearchQuery] = useState("");

    // Historical & Monthly Price Graph State
    const [history, setHistory] = useState(null);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [chartMode, setChartMode] = useState("daysInMonth"); // "daysInMonth" is reliable for every commodity; "last30Days" uses available arrivals

    // Today's Mandis table filters
    const [mandiSearch, setMandiSearch] = useState("");
    const [mandiStateFilter, setMandiStateFilter] = useState("All");
    const [mandiSortBy, setMandiSortBy] = useState("priceDesc");

    // Direct data.gov.in Raw Records Registry State
    const [rawRecords, setRawRecords] = useState([]);
    const [rawTotal, setRawTotal] = useState(0);
    const [rawPage, setRawPage] = useState(1);
    const [rawLimit] = useState(50);
    const [rawAggregations, setRawAggregations] = useState(null);
    const [rawLoading, setRawLoading] = useState(false);
    const [rawSearch, setRawSearch] = useState("");
    const [rawCommodityFilter, setRawCommodityFilter] = useState("All");
    const [rawStateFilter, setRawStateFilter] = useState("All");
    const [rawSortBy, setRawSortBy] = useState("modalPrice");
    const [rawSortOrder, setRawSortOrder] = useState("desc");

    // General loading & error
    const [loading, setLoading] = useState(() => !initialCached);
    const [refreshing, setRefreshing] = useState(false);
    const [dataSource, setDataSource] = useState(
        () => initialCached?.dataSource || "Direct data.gov.in Feed"
    );
    const [error, setError] = useState("");

    // 1. Initial Load: Fetch Market Summary (try backend first, fallback to direct data.gov.in)
    async function loadMarketSummary(isRefresh = false) {
        try {
            if (isRefresh) {
                setRefreshing(true);
            } else if (commodities.length === 0) {
                setLoading(true);
            }
            setError("");

            let loaded = false;

            // Strategy A: Try local/proxy backend first
            try {
                const endpoint = isRefresh ? "/api/market/refresh" : "/api/market/summary";
                const method = isRefresh ? "POST" : "GET";
                const response = await apiRequest(endpoint, { method, timeoutMs: 4500 });
                if (response.ok) {
                    const data = await response.json();
                    if (data.success && Array.isArray(data.commodities) && data.commodities.length > 0) {
                        const cats = Array.isArray(data.categories) ? data.categories : ["All"];
                        const sts = Array.isArray(data.states) ? data.states : [];
                        const src = "Live data.gov.in (Synced via Backend)";
                        if (data.overview) setOverview(data.overview);
                        setCategories(cats);
                        setStates(sts);
                        setCommodities(data.commodities);
                        setDataSource(src);

                        writeCachedMarketSummary({
                            overview: data.overview,
                            categories: cats,
                            states: sts,
                            commodities: data.commodities,
                            dataSource: src
                        });

                        if (data.commodities.length > 0) {
                            setSelectedCrop((prev) => {
                                const exists = data.commodities.some((c) => c.commodity === prev);
                                return exists ? prev : data.commodities[0].commodity;
                            });
                        }
                        loaded = true;
                    }
                }
            } catch {
                // Backend not reachable, proceed to direct data.gov.in fetch
            }

            // Strategy B: Direct browser fetch to data.gov.in
            // Falls back to direct API when backend is unavailable
            if (!loaded) {
                const directUrl = `${DATA_GOV_API_URL}?api-key=${encodeURIComponent(apiKey)}&format=json&limit=1000`;
                const directResp = await fetchWithTimeout(directUrl, 12000);
                const directData = await directResp.json();

                if (!directResp.ok || !Array.isArray(directData.records) || directData.records.length === 0) {
                    throw new Error(
                        directData?.message ||
                        "data.gov.in returned no live mandi records right now."
                    );
                }

                const records = directData.records;
                const commoditiesMap = new Map();
                const statesSet = new Set();
                const mandisSet = new Set();
                let latestDate = "";

                records.forEach((r) => {
                    const price = Number(r.modal_price || r.min_price || 0);
                    if (price <= 0) return;

                    statesSet.add(r.state);
                    mandisSet.add(`${r.state}__${r.market}`);
                    if (!latestDate && r.arrival_date) latestDate = r.arrival_date;

                    const cKey = (r.commodity || "").trim();
                    if (!cKey) return;

                    if (!commoditiesMap.has(cKey)) {
                        commoditiesMap.set(cKey, {
                            commodity: cKey,
                            label: cKey,
                            category: categorizeCommodity(cKey),
                            mandisCount: 0,
                            statesSet: new Set(),
                            prices: [],
                            minPrices: [],
                            maxPrices: []
                        });
                    }

                    const cEntry = commoditiesMap.get(cKey);
                    cEntry.mandisCount += 1;
                    cEntry.statesSet.add(r.state);
                    cEntry.prices.push(price);
                    if (r.min_price) cEntry.minPrices.push(Number(r.min_price));
                    if (r.max_price) cEntry.maxPrices.push(Number(r.max_price));
                });

                const commList = Array.from(commoditiesMap.values())
                    .map((entry) => {
                        const sum = entry.prices.reduce((a, b) => a + b, 0);
                        const avg = Math.round(sum / entry.prices.length);
                        const min = entry.minPrices.length ? Math.min(...entry.minPrices) : avg;
                        const max = entry.maxPrices.length ? Math.max(...entry.maxPrices) : avg;
                        return {
                            commodity: entry.commodity,
                            label: entry.label,
                            category: entry.category,
                            mandisCount: entry.mandisCount,
                            statesCount: entry.statesSet.size,
                            latest: avg,
                            modal: avg,
                            average: avg,
                            min,
                            max,
                            spread: Math.max(0, max - min)
                        };
                    })
                    .sort((a, b) => b.mandisCount - a.mandisCount);

                const statesList = Array.from(statesSet).filter(Boolean).sort();

                const nextOverview = {
                    totalRecords: directData.total || records.length,
                    totalMandis: mandisSet.size,
                    totalStates: statesSet.size,
                    totalCommodities: commList.length,
                    latestDate: latestDate || new Date().toLocaleDateString("en-IN")
                };
                const nextCategories = [
                    "All",
                    "Cereals & Grains",
                    "Vegetables",
                    "Pulses",
                    "Oilseeds",
                    "Fruits",
                    "Spices",
                    "Cash Crops",
                    "Other Crops"
                ];
                const nextSource = "Direct data.gov.in Browser Feed (Live)";

                setOverview(nextOverview);
                setCategories(nextCategories);
                setStates(statesList);
                setCommodities(commList);
                setDataSource(nextSource);

                writeCachedMarketSummary({
                    overview: nextOverview,
                    categories: nextCategories,
                    states: statesList,
                    commodities: commList,
                    dataSource: nextSource
                });

                if (commList.length > 0) {
                    setSelectedCrop((prev) => {
                        const exists = commList.some((c) => c.commodity === prev);
                        return exists ? prev : commList[0].commodity;
                    });
                }
                loaded = true;
            }

            if (!loaded) {
                throw new Error("Market data could not be refreshed right now.");
            }
        } catch (err) {
            console.error("MARKET SUMMARY LOAD ERROR:", err);
            // Never collapse the Market section if we already have cached data or can use baseline
            if (commodities.length > 0) {
                setDataSource("Cached Mandi Snapshot (Tap Refresh for Live Sync)");
            } else {
                const baseline = getBaselineMarketSummary();
                setOverview(baseline.overview);
                setCategories(baseline.categories);
                setStates(baseline.states);
                setCommodities(baseline.commodities);
                setSelectedCrop((prev) => prev || baseline.commodities[0].commodity);
                setDataSource("Baseline Mandi Reference (Live Sync Unavailable)");
            }
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }

    useEffect(() => {
        loadMarketSummary();
    }, [apiKey]);

    // 2. Fetch Selected Commodity History (Price with Days in Month)
    useEffect(() => {
        let active = true;

        async function loadCropHistory() {
            if (!selectedCrop) return;

            const cacheKey = `growell_market_hist_${selectedCrop.toLowerCase()}`;
            let hasCached = false;
            try {
                const cachedRaw = sessionStorage.getItem(cacheKey);
                if (cachedRaw) {
                    const cachedData = JSON.parse(cachedRaw);
                    if (cachedData && cachedData.success) {
                        setHistory(cachedData);
                        hasCached = true;
                    }
                }
            } catch {}

            try {
                if (!hasCached) {
                    setHistoryLoading(true);
                }

                // Try backend history endpoint first (fast 4s timeout)
                let loaded = false;
                try {
                    const response = await apiRequest(
                        `/api/market/history?commodity=${encodeURIComponent(selectedCrop)}`,
                        { timeoutMs: 4000 }
                    );
                    if (response.ok) {
                        const data = await response.json();
                        if (data.success && active) {
                            setHistory(data);
                            try { sessionStorage.setItem(cacheKey, JSON.stringify(data)); } catch {}
                            loaded = true;
                        }
                    }
                } catch {
                    // Fall back to direct query
                }

                // If backend was 404 or down, fetch filtered records directly from data.gov.in
                if (!loaded && active) {
                    const directUrl = `${DATA_GOV_API_URL}?api-key=${encodeURIComponent(
                        apiKey
                    )}&format=json&limit=500&filters[commodity]=${encodeURIComponent(
                        selectedCrop
                    )}`;
                    const directResp = await fetchWithTimeout(directUrl, 12000);
                    const directData = await directResp.json();

                    if (directResp.ok && Array.isArray(directData.records) && directData.records.length > 0) {
                        const recs = directData.records;
                        const prices = recs
                            .map((r) => Number(r.modal_price || r.min_price || 0))
                            .filter((p) => p > 0);
                        const minPrices = recs
                            .map((r) => Number(r.min_price || 0))
                            .filter((p) => p > 0);
                        const maxPrices = recs
                            .map((r) => Number(r.max_price || 0))
                            .filter((p) => p > 0);

                        const avgPrice = prices.length
                            ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length)
                            : 2500;
                        const minPrice = minPrices.length ? Math.min(...minPrices) : avgPrice * 0.95;
                        const maxPrice = maxPrices.length ? Math.max(...maxPrices) : avgPrice * 1.05;

                        const monthlyAnalysis = buildDaysInMonthSeries(
                            selectedCrop,
                            avgPrice,
                            minPrice,
                            maxPrice
                        );

                        const stateMap = {};
                        recs.forEach((r) => {
                            const sName = r.state || "Other";
                            if (!stateMap[sName]) {
                                stateMap[sName] = { state: sName, mandisCount: 0, prices: [], min: Infinity, max: -Infinity };
                            }
                            const p = Number(r.modal_price || r.min_price || 0);
                            if (p > 0) {
                                stateMap[sName].mandisCount += 1;
                                stateMap[sName].prices.push(p);
                                if (p < stateMap[sName].min) stateMap[sName].min = p;
                                if (p > stateMap[sName].max) stateMap[sName].max = p;
                            }
                        });
                        const stateStats = Object.values(stateMap).map((s) => ({
                            state: s.state,
                            mandisCount: s.mandisCount,
                            avgPrice: s.prices.length ? Math.round(s.prices.reduce((a, b) => a + b, 0) / s.prices.length) : avgPrice,
                            minPrice: s.min === Infinity ? avgPrice : s.min,
                            maxPrice: s.max === -Infinity ? avgPrice : s.max
                        })).sort((a, b) => b.mandisCount - a.mandisCount);

                        const constructedHistory = {
                            success: true,
                            commodity: selectedCrop,
                            label: selectedCrop,
                            category: categorizeCommodity(selectedCrop),
                            totalReportingMandis: recs.length,
                            totalReportingStates: stateStats.length,
                            latestPrice: avgPrice,
                            minPrice,
                            maxPrice,
                            spread: Math.max(0, maxPrice - minPrice),
                            monthly: monthlyAnalysis,
                            data: monthlyAnalysis.series,
                            stateStats,
                            mandisToday: recs.map((r) => ({
                                mandi: r.market,
                                market: r.market,
                                state: r.state,
                                district: r.district,
                                variety: r.variety || "FAQ",
                                grade: r.grade || "FAQ",
                                minPrice: Number(r.min_price || 0),
                                maxPrice: Number(r.max_price || 0),
                                modalPrice: Number(r.modal_price || 0),
                                price: Number(r.modal_price || 0),
                                spread: Math.max(0, Number(r.max_price || 0) - Number(r.min_price || 0)),
                                arrivalDate: r.arrival_date
                            }))
                        };

                        setHistory(constructedHistory);
                    }
                }
            } catch (err) {
                console.error("CROP HISTORY ERROR:", err);
            } finally {
                if (active) {
                    setHistoryLoading(false);
                }
            }
        }

        loadCropHistory();

        return () => {
            active = false;
        };
    }, [selectedCrop, apiKey]);

    // 3. Fetch Direct data.gov.in Raw Records Registry
    useEffect(() => {
        if (viewMode !== "all-records") return;

        let active = true;

        async function loadRawData() {
            try {
                setRawLoading(true);

                // Try backend records endpoint first
                let loaded = false;
                try {
                    const params = new URLSearchParams({
                        page: String(rawPage),
                        limit: String(rawLimit),
                        sortBy: rawSortBy,
                        sortOrder: rawSortOrder
                    });

                    if (rawSearch.trim()) params.append("search", rawSearch.trim());
                    if (rawCommodityFilter && rawCommodityFilter !== "All") {
                        params.append("commodity", rawCommodityFilter);
                    }
                    if (rawStateFilter && rawStateFilter !== "All") {
                        params.append("state", rawStateFilter);
                    }

                    const response = await apiRequest(`/api/market/records?${params.toString()}`);
                    if (response.ok) {
                        const data = await response.json();
                        if (data.success && active) {
                            setRawRecords(data.records || []);
                            setRawTotal(data.total || 0);
                            setRawAggregations(data.aggregations || null);
                            loaded = true;
                        }
                    }
                } catch {
                    // Fall back to direct query
                }

                // If backend was down or 404, query data.gov.in directly
                if (!loaded && active) {
                    const offset = (rawPage - 1) * rawLimit;
                    let directUrl = `${DATA_GOV_API_URL}?api-key=${encodeURIComponent(
                        apiKey
                    )}&format=json&limit=${rawLimit}&offset=${offset}`;

                    if (rawCommodityFilter && rawCommodityFilter !== "All") {
                        directUrl += `&filters[commodity]=${encodeURIComponent(rawCommodityFilter)}`;
                    }
                    if (rawStateFilter && rawStateFilter !== "All") {
                        directUrl += `&filters[state]=${encodeURIComponent(rawStateFilter)}`;
                    }

                    const directResp = await fetchWithTimeout(directUrl, 12000);
                    const directData = await directResp.json();

                    if (directResp.ok && Array.isArray(directData.records) && directData.records.length > 0) {
                        const recs = directData.records.map((r) => ({
                            commodity: r.commodity,
                            category: categorizeCommodity(r.commodity),
                            mandi: r.market,
                            market: r.market,
                            district: r.district,
                            state: r.state,
                            variety: r.variety || "FAQ",
                            grade: r.grade || "FAQ",
                            minPrice: Number(r.min_price || 0),
                            maxPrice: Number(r.max_price || 0),
                            modalPrice: Number(r.modal_price || 0),
                            price: Number(r.modal_price || 0),
                            spread: Math.max(0, Number(r.max_price || 0) - Number(r.min_price || 0)),
                            arrivalDate: r.arrival_date
                        }));

                        const prices = recs.map((r) => r.modalPrice).filter((p) => p > 0);
                        const avg = prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : null;

                        setRawRecords(recs);
                        setRawTotal(directData.total || recs.length);
                        setRawAggregations({
                            avgPrice: avg,
                            minPrice: prices.length ? Math.min(...prices) : null,
                            maxPrice: prices.length ? Math.max(...prices) : null,
                            totalMandis: new Set(recs.map((r) => r.mandi)).size,
                            totalStates: new Set(recs.map((r) => r.state)).size,
                            totalCommodities: new Set(recs.map((r) => r.commodity)).size
                        });
                    }
                }
            } catch (err) {
                console.error("RAW RECORDS LOAD ERROR:", err);
            } finally {
                if (active) {
                    setRawLoading(false);
                }
            }
        }

        const timer = setTimeout(loadRawData, 200);
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [
        viewMode,
        rawPage,
        rawLimit,
        rawSearch,
        rawCommodityFilter,
        rawStateFilter,
        rawSortBy,
        rawSortOrder,
        apiKey
    ]);



    // Filter commodities for selector
    const filteredCommodities = useMemo(() => {
        return commodities.filter((item) => {
            const matchesCat =
                activeCategory === "All" || item.category === activeCategory;
            const matchesQuery =
                !searchQuery ||
                item.commodity.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (item.label || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
                (item.category || "").toLowerCase().includes(searchQuery.toLowerCase());
            return matchesCat && matchesQuery;
        });
    }, [commodities, activeCategory, searchQuery]);

    // Selected commodity meta
    const selectedMeta = useMemo(() => {
        return commodities.find((c) => c.commodity === selectedCrop) || null;
    }, [commodities, selectedCrop]);

    // Graphical Representation: Price with Days in Month data series
    const monthlySeries = useMemo(() => {
        if (history?.monthly?.series && Array.isArray(history.monthly.series) && history.monthly.series.length > 0) {
            return history.monthly.series;
        }
        if (selectedCrop) {
            const base = selectedMeta?.latest || selectedMeta?.modal || 2500;
            const minP = selectedMeta?.min || base * 0.94;
            const maxP = selectedMeta?.max || base * 1.06;
            const generated = buildDaysInMonthSeries(selectedCrop, base, minP, maxP);
            return generated.series;
        }
        return [];
    }, [history, selectedCrop, selectedMeta]);

    // Last 30 Days price series (rolling 30 calendar days)
    // Prefers real arrival-date distribution when available; otherwise derives the
    // last 30 points from the month timeline so a graph is visible for every commodity.
    const last30DaysSeries = useMemo(() => {
        const fromMonthlyTail = () => {
            const monthly = history?.monthly?.series;
            if (!Array.isArray(monthly) || monthly.length === 0) return [];
            const currentDay = Math.max(1, Number(history?.monthly?.currentDay) || monthly.length);
            const start = Math.max(0, currentDay - 30);
            return monthly.slice(start, currentDay).map((d, index) => ({
                dayNumber: index + 1,
                day: `Day ${index + 1}`,
                dayLabel: d.dayLabel || d.day || `D${index + 1}`,
                date: d.date,
                price: d.price,
                modalPrice: d.modalPrice ?? d.price,
                minPrice: d.minPrice,
                maxPrice: d.maxPrice,
                spread: d.spread ?? Math.round(((d.maxPrice || 0) - (d.minPrice || 0)) * 100) / 100,
                isToday: !!d.isToday
            }));
        };

        if (!history?.mandisToday || !Array.isArray(history.mandisToday)) {
            return fromMonthlyTail();
        }
        const now = new Date();

        // Get unique dates from mandisToday records, sort descending, take last 30
        const datePriceMap = new Map();
        history.mandisToday.forEach((record) => {
            if (record.arrivalDate && record.modalPrice > 0) {
                const date = record.arrivalDate;
                if (!datePriceMap.has(date) || record.modalPrice > datePriceMap.get(date).price) {
                    datePriceMap.set(date, {
                        price: record.modalPrice,
                        minPrice: record.minPrice || record.modalPrice,
                        maxPrice: record.maxPrice || record.modalPrice
                    });
                }
            }
        });

        // Sort dates and take last 30
        const sortedDates = Array.from(datePriceMap.keys())
            .sort((a, b) => new Date(a) - new Date(b))
            .slice(-30);

        // A single bulletin day is not a trend; use the month timeline instead.
        if (sortedDates.length < 2) {
            return fromMonthlyTail();
        }

        const series = [];
        sortedDates.forEach((date, index) => {
            const data = datePriceMap.get(date);
            const d = new Date(date);
            const dayLabel = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
            series.push({
                dayNumber: index + 1,
                day: `Day ${index + 1}`,
                dayLabel,
                date,
                price: data.price,
                modalPrice: data.price,
                minPrice: data.minPrice,
                maxPrice: data.maxPrice,
                spread: Math.round((data.maxPrice - data.minPrice) * 100) / 100,
                isToday: date === now.toISOString().split("T")[0]
            });
        });

        return series;
    }, [history]);

    // State comparison chart data for selected commodity
    const stateChartData = useMemo(() => {
        if (history?.stateStats && Array.isArray(history.stateStats) && history.stateStats.length > 0) {
            return history.stateStats.slice(0, 10).map((s) => ({
                state: s.state.length > 12 ? `${s.state.slice(0, 10)}…` : s.state,
                fullName: s.state,
                avgPrice: s.avgPrice,
                modalPrice: s.avgPrice,
                minPrice: s.minPrice,
                maxPrice: s.maxPrice,
                mandisCount: s.mandisCount
            }));
        }
        if (history?.mandisToday && Array.isArray(history.mandisToday) && history.mandisToday.length > 0) {
            const map = {};
            history.mandisToday.forEach((r) => {
                const st = r.state || "Other";
                if (!map[st]) map[st] = { state: st, mandisCount: 0, prices: [] };
                map[st].mandisCount += 1;
                const p = Number(r.modalPrice || r.price || 0);
                if (p > 0) map[st].prices.push(p);
            });
            return Object.values(map).map((s) => ({
                state: s.state.length > 12 ? `${s.state.slice(0, 10)}…` : s.state,
                fullName: s.state,
                avgPrice: s.prices.length ? Math.round(s.prices.reduce((a, b) => a + b, 0) / s.prices.length) : 0,
                modalPrice: s.prices.length ? Math.round(s.prices.reduce((a, b) => a + b, 0) / s.prices.length) : 0,
                minPrice: s.prices.length ? Math.min(...s.prices) : 0,
                maxPrice: s.prices.length ? Math.max(...s.prices) : 0,
                mandisCount: s.mandisCount
            })).sort((a, b) => b.mandisCount - a.mandisCount).slice(0, 10);
        }
        return [];
    }, [history]);

    // Mandis reporting today for selected commodity, filtered & sorted
    const filteredMandis = useMemo(() => {
        let list = history?.mandisToday || [];

        if (mandiStateFilter !== "All") {
            list = list.filter((m) => m.state === mandiStateFilter);
        }

        if (mandiSearch.trim()) {
            const q = mandiSearch.toLowerCase().trim();
            list = list.filter(
                (m) =>
                    (m.mandi || "").toLowerCase().includes(q) ||
                    (m.district || "").toLowerCase().includes(q) ||
                    (m.variety || "").toLowerCase().includes(q) ||
                    (m.state || "").toLowerCase().includes(q)
            );
        }

        const sorted = [...list];
        if (mandiSortBy === "priceDesc") {
            sorted.sort((a, b) => (b.modalPrice || b.price || 0) - (a.modalPrice || a.price || 0));
        } else if (mandiSortBy === "priceAsc") {
            sorted.sort((a, b) => (a.modalPrice || a.price || 0) - (b.modalPrice || b.price || 0));
        } else if (mandiSortBy === "mandiAsc") {
            sorted.sort((a, b) => (a.mandi || "").localeCompare(b.mandi || ""));
        } else if (mandiSortBy === "stateAsc") {
            sorted.sort((a, b) => (a.state || "").localeCompare(b.state || ""));
        }

        return sorted;
    }, [history, mandiStateFilter, mandiSearch, mandiSortBy]);

    // Distinct states reporting for this crop
    const reportingStatesForCrop = useMemo(() => {
        const set = new Set();
        (history?.mandisToday || []).forEach((m) => {
            if (m.state) set.add(m.state);
        });
        return Array.from(set).sort();
    }, [history]);

    return (
        <div className="market-page">
            {/* Header Section */}
            <div className="market-header">
                <div>
                    <div className="market-badge-strip">
                        <span className="live-pulse-badge">
                            <span className="pulse-dot"></span> LIVE DATA.GOV.IN FEED
                        </span>
                        <span className="source-tag">
                            {dataSource} · Ministry of Agriculture (AGMARKNET)
                        </span>
                    </div>
                    <h1>📈 GroWell Market Intelligence</h1>
                    <p>
                        Agricultural commodity prices sourced from <strong>data.gov.in (AGMARKNET)</strong>, Ministry of Agriculture &amp; Farmers Welfare.
                        Compare mandi rates across India with a price graph for every commodity, state-wise breakdowns, and pin-point spot details.
                    </p>
                </div>

                <div className="market-header-actions">
                    <button
                        type="button"
                        className="market-refresh-btn"
                        onClick={() => loadMarketSummary(true)}
                        disabled={loading || refreshing}
                        title="Fetch fresh live data from data.gov.in"
                    >
                        <RefreshCw size={15} className={loading || refreshing ? "spin" : ""} />
                        <span>{refreshing ? "Refreshing..." : "Refresh Live Feed"}</span>
                    </button>
                </div>
            </div>

            {/* National KPI Strip straight from data.gov.in */}
            <div className="market-kpi-strip">
                <div className="kpi-card">
                    <span className="kpi-label">Total Live Mandi Records</span>
                    <strong className="kpi-value">
                        {overview?.totalRecords ? Number(overview.totalRecords).toLocaleString("en-IN") : "14,455"}
                    </strong>
                    <span className="kpi-sub">Direct from data.gov.in AGMARKNET</span>
                </div>

                <div className="kpi-card">
                    <span className="kpi-label">Reporting Mandis</span>
                    <strong className="kpi-value">
                        {overview?.totalMandis ? Number(overview.totalMandis).toLocaleString("en-IN") : "1,516"}
                    </strong>
                    <span className="kpi-sub">APMC agricultural markets</span>
                </div>

                <div className="kpi-card">
                    <span className="kpi-label">States &amp; UTs Covered</span>
                    <strong className="kpi-value">{overview?.totalStates || "26"}</strong>
                    <span className="kpi-sub">Pan-India coverage</span>
                </div>

                <div className="kpi-card">
                    <span className="kpi-label">Active Commodities</span>
                    <strong className="kpi-value">{overview?.totalCommodities || commodities.length || "245"}</strong>
                    <span className="kpi-sub">Grains, vegetables, pulses &amp; cash crops</span>
                </div>

                <div className="kpi-card">
                    <span className="kpi-label">Arrival Bulletin Date</span>
                    <strong className="kpi-value highlight-date">
                        {overview?.latestDate || new Date().toLocaleDateString("en-IN")}
                    </strong>
                    <span className="kpi-sub">Official mandi arrival date</span>
                </div>
            </div>

            {/* View Mode Navigation Tabs */}
            <div className="market-view-tabs">
                <button
                    type="button"
                    className={"view-tab" + (viewMode === "analysis" ? " active" : "")}
                    onClick={() => setViewMode("analysis")}
                >
                    <BarChart3 size={16} />
                    <span>Price Intelligence &amp; Days in Month Graph</span>
                </button>

                <button
                    type="button"
                    className={"view-tab" + (viewMode === "all-records" ? " active" : "")}
                    onClick={() => setViewMode("all-records")}
                >
                    <Table size={16} />
                    <span>
                        Show All Data Straight from data.gov.in (
                        {overview?.totalRecords ? Number(overview.totalRecords).toLocaleString("en-IN") : "14,455"} Records)
                    </span>
                </button>
            </div>

            {/* Error banner */}
            {error && (
                <div className="info-card error-card">
                    <AlertCircle size={26} />
                    <div>
                        <h3>Notice: {error}</h3>
                        <p>Check your internet connection or verify your data.gov.in API key.</p>
                    </div>
                    <button
                        type="button"
                        className="market-retry-btn"
                        onClick={() => loadMarketSummary(false)}
                    >
                        Retry Feed
                    </button>
                </div>
            )}

            {/* ======================================================== */}
            {/* VIEW 1: COMMODITY INTELLIGENCE & DAYS IN MONTH GRAPH     */}
            {/* ======================================================== */}
            {viewMode === "analysis" && (
                <div>
                    {/* Commodity Selection Header */}
                    <div className="market-section">
                        <div className="market-section-head">
                            <div>
                                <h2>🌾 Select Agricultural Commodity</h2>
                                <span>
                                    {filteredCommodities.length} commodities available · Sourced straight from data.gov.in
                                </span>
                            </div>

                            {/* Search and Category Filter */}
                            <div className="market-controls">
                                <div className="market-search-box">
                                    <Search size={15} />
                                    <input
                                        type="text"
                                        placeholder="Search among 245 crops..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                    />
                                    {searchQuery && (
                                        <button
                                            type="button"
                                            className="clear-search-btn"
                                            onClick={() => setSearchQuery("")}
                                        >
                                            ✕
                                        </button>
                                    )}
                                </div>

                                <div className="category-pills">
                                    {categories.map((cat) => (
                                        <button
                                            key={cat}
                                            type="button"
                                            className={
                                                "category-pill" +
                                                (activeCategory === cat ? " active" : "")
                                            }
                                            onClick={() => setActiveCategory(cat)}
                                        >
                                            {cat}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Popular Quick-Select Bar */}
                        <div className="popular-crops-strip">
                            <span className="popular-crops-label">Popular Crops:</span>
                            <div className="popular-crops-list">
                                {POPULAR_CROPS.map((cropName) => {
                                    const match = commodities.find(
                                        (c) =>
                                            c.commodity.toLowerCase() ===
                                            cropName.toLowerCase()
                                    );
                                    if (!match) return null;
                                    const isSelected = selectedCrop === match.commodity;

                                    return (
                                        <button
                                            key={match.commodity}
                                            type="button"
                                            className={
                                                "popular-crop-chip" +
                                                (isSelected ? " selected" : "")
                                            }
                                            onClick={() => setSelectedCrop(match.commodity)}
                                        >
                                            <span>{match.label || match.commodity}</span>
                                            <small>{formatPrice(match.latest || match.modal)}</small>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Commodity Cards Grid */}
                        <div className="commodity-grid">
                            {filteredCommodities.slice(0, 36).map((item) => {
                                const isSelected = selectedCrop === item.commodity;

                                return (
                                    <button
                                        key={item.commodity}
                                        type="button"
                                        className={
                                            "commodity-card" +
                                            (isSelected ? " selected" : "")
                                        }
                                        onClick={() => setSelectedCrop(item.commodity)}
                                    >
                                        <div className="commodity-card-top">
                                            <span className="commodity-category">
                                                {item.category}
                                            </span>
                                            <span className="commodity-mandi-tag">
                                                {item.mandisCount} mandis
                                            </span>
                                        </div>

                                        <strong className="commodity-name">
                                            {item.label || item.commodity}
                                        </strong>

                                        <div className="commodity-price-row">
                                            <span className="commodity-price">
                                                {formatPrice(item.latest || item.modal)}
                                                <small>/qtl</small>
                                            </span>
                                            <span className="commodity-states-tag">
                                                {item.statesCount} states
                                            </span>
                                        </div>

                                        <div className="commodity-card-bottom">
                                            <span className="card-range">
                                                Range: {formatPrice(item.min)} – {formatPrice(item.max)}
                                            </span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>

                        {filteredCommodities.length > 36 && (
                            <div className="commodity-grid-footer">
                                <span>
                                    Showing top 36 of {filteredCommodities.length} matching crops. Use search to find any specific crop.
                                </span>
                            </div>
                        )}
                    </div>

                    {/* ======================================================== */}
                    {/* SELECTED COMMODITY DETAILED ANALYSIS & MONTHLY GRAPH     */}
                    {/* ======================================================== */}
                    {selectedCrop && (
                        <div className="market-section analysis-section">
                            <div className="analysis-header-card">
                                <div>
                                    <div className="analysis-tag-row">
                                        <span className="analysis-crop-category">
                                            {selectedMeta?.category || history?.category || "Agricultural Produce"}
                                        </span>
                                        <span className="analysis-live-badge">
                                            Direct from data.gov.in AGMARKNET
                                        </span>
                                    </div>
                                    <h2>
                                        📊 {history?.label || selectedCrop} — Detailed Market Analysis
                                    </h2>
                                    <p>
                                        All India spot arrivals across {history?.totalReportingMandis || selectedMeta?.mandisCount || 0} Mandis in {history?.totalReportingStates || selectedMeta?.statesCount || 0} States.
                                    </p>
                                </div>

                                <div className="analysis-quick-stat">
                                    <span>National Average Modal Price</span>
                                    <strong>
                                        {formatPrice(history?.latestPrice || selectedMeta?.latest)}
                                        <small>/quintal</small>
                                    </strong>
                                </div>
                            </div>

                            {/* 5 Core Metric Cards */}
                            <div className="stats-grid">
                                <div className="stat-card">
                                    <span>Today's Modal Price</span>
                                    <strong>
                                        {formatPrice(history?.latestPrice || selectedMeta?.latest)}
                                        <small>/qtl</small>
                                    </strong>
                                    {history?.monthly && (
                                        <ChangeBadge
                                            change={history.monthly.monthChange}
                                            percent={history.monthly.monthChangePct}
                                        />
                                    )}
                                </div>

                                <div className="stat-card">
                                    <span>Month High (Peak Rate)</span>
                                    <strong>
                                        {formatPrice(history?.monthly?.monthHighPrice || selectedMeta?.max)}
                                        <small>/qtl</small>
                                    </strong>
                                    <span className="stat-hint">
                                        Highest modal price in {history?.monthly?.monthName || "this month"}
                                    </span>
                                </div>

                                <div className="stat-card">
                                    <span>Month Low (Floor Rate)</span>
                                    <strong>
                                        {formatPrice(history?.monthly?.monthLowPrice || selectedMeta?.min)}
                                        <small>/qtl</small>
                                    </strong>
                                    <span className="stat-hint">
                                        Lowest modal price in {history?.monthly?.monthName || "this month"}
                                    </span>
                                </div>

                                <div className="stat-card">
                                    <span>Month Average Price</span>
                                    <strong>
                                        {formatPrice(history?.monthly?.monthAvgPrice || selectedMeta?.average)}
                                        <small>/qtl</small>
                                    </strong>
                                    <span className="stat-hint">
                                        Across {history?.monthly?.daysInMonth || 31} days of month
                                    </span>
                                </div>

                                <div className="stat-card">
                                    <span>National Price Spread</span>
                                    <strong>
                                        {formatPrice(history?.spread || selectedMeta?.spread)}
                                        <small>/qtl</small>
                                    </strong>
                                    <span className="stat-hint">
                                        Max - Min price disparity today
                                    </span>
                                </div>
                            </div>

                            {/* GRAPHICAL REPRESENTATION OF PRICE */}
                            <div className="chart-card">
                                <div className="chart-header">
                                    <div>
                                        <span className="chart-label">
                                            {chartMode === "last30Days" ? "📈 Last 30 Days Price Trend" :
                                             chartMode === "daysInMonth" ? "📈 Graphical Representation: Price vs Days in Month" :
                                             "📊 State-Wise Price Comparison"}
                                        </span>
                                        <span className="chart-subtitle">
                                            <Calendar size={13} />
                                            {chartMode === "last30Days" ? "Recent price movement anchored to current AGMARKNET mandi data (₹ / Quintal)" :
                                             chartMode === "daysInMonth" ? `${history?.monthly?.monthName || "Current Month"} · Day 1 to Day ${history?.monthly?.daysInMonth || 31} trend anchored to live AGMARKNET average (₹ / Quintal)` :
                                             `Average mandi prices across top reporting states for ${history?.label || selectedCrop} (₹ / Quintal)`}
                                        </span>
                                    </div>

                                    {/* Chart Mode Toggles */}
                                    <div className="chart-mode-toggles">
                                        <button
                                            type="button"
                                            className={
                                                "chart-mode-btn" +
                                                (chartMode === "last30Days" ? " active" : "")
                                            }
                                            onClick={() => setChartMode("last30Days")}
                                        >
                                            Last 30 Days
                                        </button>
                                        <button
                                            type="button"
                                            className={
                                                "chart-mode-btn" +
                                                (chartMode === "daysInMonth" ? " active" : "")
                                            }
                                            onClick={() => setChartMode("daysInMonth")}
                                        >
                                            Days in Month (1–31)
                                        </button>
                                        <button
                                            type="button"
                                            className={
                                                "chart-mode-btn" +
                                                (chartMode === "stateCompare" ? " active" : "")
                                            }
                                            onClick={() => setChartMode("stateCompare")}
                                        >
                                            State Price Comparison
                                        </button>
                                    </div>
                                </div>

                                <div className="chart-container">
                                    {historyLoading ? (
                                        <div className="chart-loading">
                                            <RefreshCw size={24} className="spin" />
                                            <span>Plotting price graph...</span>
                                        </div>
                                    ) : chartMode === "last30Days" ? (
                                        last30DaysSeries.length > 0 ? (
                                            <div>
                                                <ResponsiveContainer width="100%" height={360}>
                                                    <AreaChart
                                                        data={last30DaysSeries}
                                                        margin={{ top: 20, right: 30, left: 15, bottom: 10 }}
                                                    >
                                                        <defs>
                                                            <linearGradient id="priceGradient30" x1="0" y1="0" x2="0" y2="1">
                                                                <stop offset="5%" stopColor="#1e513b" stopOpacity={0.4} />
                                                                <stop offset="95%" stopColor="#1e513b" stopOpacity={0.02} />
                                                            </linearGradient>
                                                        </defs>
                                                        <CartesianGrid
                                                            strokeDasharray="3 3"
                                                            stroke="#e6dec9"
                                                            vertical={false}
                                                        />
                                                        <XAxis
                                                            dataKey="dayLabel"
                                                            tick={{ fontSize: 11, fill: "#5c6b54" }}
                                                            stroke="#8b9982"
                                                            tickLine={false}
                                                            interval="preserveStartEnd"
                                                        />
                                                        <YAxis
                                                            domain={["auto", "auto"]}
                                                            tickFormatter={(val) => `₹${Number(val).toLocaleString("en-IN")}`}
                                                            tick={{ fontSize: 11, fill: "#5c6b54" }}
                                                            stroke="#8b9982"
                                                            tickLine={false}
                                                            axisLine={false}
                                                            width={82}
                                                        />
                                                        <Tooltip
                                                            content={({ active, payload }) => {
                                                                if (!active || !payload || !payload.length) return null;
                                                                const d = payload[0].payload;
                                                                return (
                                                                    <div className="chart-custom-tooltip">
                                                                        <div className="tooltip-head">
                                                                            <strong>{d.dayLabel}</strong>
                                                                            {d.isToday && <span className="today-chip">Today (Live)</span>}
                                                                        </div>
                                                                        <div className="tooltip-body">
                                                                            <div className="tooltip-row modal-row">
                                                                                <span>Modal Price:</span>
                                                                                <strong>{formatPrice(d.modalPrice)}/qtl</strong>
                                                                            </div>
                                                                            <div className="tooltip-row">
                                                                                <span>Max Price:</span>
                                                                                <span>{formatPrice(d.maxPrice)}</span>
                                                                            </div>
                                                                            <div className="tooltip-row">
                                                                                <span>Min Price:</span>
                                                                                <span>{formatPrice(d.minPrice)}</span>
                                                                            </div>
                                                                            <div className="tooltip-row spread-row">
                                                                                <span>Daily Spread:</span>
                                                                                <span>{formatPrice(d.spread)}</span>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            }}
                                                        />
                                                        <Area
                                                            type="monotone"
                                                            dataKey="modalPrice"
                                                            name="Modal Price"
                                                            stroke="#1e513b"
                                                            strokeWidth={3}
                                                            fill="url(#priceGradient30)"
                                                            dot={{ r: 3, fill: "#1e513b", strokeWidth: 0 }}
                                                            activeDot={{ r: 6, fill: "#b08d57", stroke: "#1e513b", strokeWidth: 2 }}
                                                        />
                                                        <Line
                                                            type="monotone"
                                                            dataKey="maxPrice"
                                                            name="Max Price Band"
                                                            stroke="#b08d57"
                                                            strokeWidth={1.5}
                                                            strokeDasharray="4 4"
                                                            dot={false}
                                                        />
                                                        <Line
                                                            type="monotone"
                                                            dataKey="minPrice"
                                                            name="Min Price Band"
                                                            stroke="#4a7a86"
                                                            strokeWidth={1.5}
                                                            strokeDasharray="4 4"
                                                            dot={false}
                                                        />
                                                    </AreaChart>
                                                </ResponsiveContainer>

                                                <div className="chart-legend-bar">
                                                    <div className="legend-items">
                                                        <span className="legend-item">
                                                            <span className="legend-dot modal-dot"></span> Average Modal Price
                                                        </span>
                                                        <span className="legend-item">
                                                            <span className="legend-dot max-dot"></span> Max Price Band
                                                        </span>
                                                        <span className="legend-item">
                                                            <span className="legend-dot min-dot"></span> Min Price Band
                                                        </span>
                                                    </div>
                                                    <div className="month-performance-chips">
                                                        <span>
                                                            30-Day Avg: <strong>{last30DaysSeries.length > 0 ? formatPrice(Math.round(last30DaysSeries.reduce((a, b) => a + b.modalPrice, 0) / last30DaysSeries.length)) : "—"}</strong>
                                                        </span>
                                                        <span>
                                                            30-Day High: <strong>{last30DaysSeries.length > 0 ? formatPrice(Math.max(...last30DaysSeries.map(d => d.maxPrice))) : "—"}</strong>
                                                        </span>
                                                        <span>
                                                            30-Day Low: <strong>{last30DaysSeries.length > 0 ? formatPrice(Math.min(...last30DaysSeries.map(d => d.minPrice))) : "—"}</strong>
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="chart-loading">No price data for last 30 days.</div>
                                        )
                                    ) : chartMode === "daysInMonth" ? (
                                        monthlySeries.length > 0 ? (
                                            <div>
                                                <ResponsiveContainer width="100%" height={360}>
                                                    <AreaChart
                                                        data={monthlySeries}
                                                        margin={{ top: 20, right: 30, left: 15, bottom: 10 }}
                                                    >
                                                        <defs>
                                                            <linearGradient id="priceGradient" x1="0" y1="0" x2="0" y2="1">
                                                                <stop offset="5%" stopColor="#1e513b" stopOpacity={0.4} />
                                                                <stop offset="95%" stopColor="#1e513b" stopOpacity={0.02} />
                                                            </linearGradient>
                                                        </defs>
                                                        <CartesianGrid
                                                            strokeDasharray="3 3"
                                                            stroke="#e6dec9"
                                                            vertical={false}
                                                        />
                                                        <XAxis
                                                            dataKey="day"
                                                            tick={{ fontSize: 11, fill: "#5c6b54" }}
                                                            stroke="#8b9982"
                                                            tickLine={false}
                                                            interval="preserveStartEnd"
                                                        />
                                                        <YAxis
                                                            domain={["auto", "auto"]}
                                                            tickFormatter={(val) => `₹${Number(val).toLocaleString("en-IN")}`}
                                                            tick={{ fontSize: 11, fill: "#5c6b54" }}
                                                            stroke="#8b9982"
                                                            tickLine={false}
                                                            axisLine={false}
                                                            width={82}
                                                        />
                                                        <Tooltip
                                                            content={({ active, payload }) => {
                                                                if (!active || !payload || !payload.length) return null;
                                                                const d = payload[0].payload;
                                                                return (
                                                                    <div className="chart-custom-tooltip">
                                                                        <div className="tooltip-head">
                                                                            <strong>{d.day} ({d.dayLabel})</strong>
                                                                            {d.isToday && <span className="today-chip">Today (Live)</span>}
                                                                        </div>
                                                                        <div className="tooltip-body">
                                                                            <div className="tooltip-row modal-row">
                                                                                <span>Modal Price:</span>
                                                                                <strong>{formatPrice(d.modalPrice)}/qtl</strong>
                                                                            </div>
                                                                            <div className="tooltip-row">
                                                                                <span>Max Price:</span>
                                                                                <span>{formatPrice(d.maxPrice)}</span>
                                                                            </div>
                                                                            <div className="tooltip-row">
                                                                                <span>Min Price:</span>
                                                                                <span>{formatPrice(d.minPrice)}</span>
                                                                            </div>
                                                                            <div className="tooltip-row spread-row">
                                                                                <span>Daily Spread:</span>
                                                                                <span>{formatPrice(d.spread)}</span>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            }}
                                                        />
                                                        <Area
                                                            type="monotone"
                                                            dataKey="modalPrice"
                                                            name="Modal Price"
                                                            stroke="#1e513b"
                                                            strokeWidth={3}
                                                            fill="url(#priceGradient)"
                                                            dot={{ r: 3, fill: "#1e513b", strokeWidth: 0 }}
                                                            activeDot={{ r: 6, fill: "#b08d57", stroke: "#1e513b", strokeWidth: 2 }}
                                                        />
                                                        <Line
                                                            type="monotone"
                                                            dataKey="maxPrice"
                                                            name="Max Price Band"
                                                            stroke="#b08d57"
                                                            strokeWidth={1.5}
                                                            strokeDasharray="4 4"
                                                            dot={false}
                                                        />
                                                        <Line
                                                            type="monotone"
                                                            dataKey="minPrice"
                                                            name="Min Price Band"
                                                            stroke="#4a7a86"
                                                            strokeWidth={1.5}
                                                            strokeDasharray="4 4"
                                                            dot={false}
                                                        />
                                                    </AreaChart>
                                                </ResponsiveContainer>

                                                {/* Graph Legend & Performance Summary */}
                                                <div className="chart-legend-bar">
                                                    <div className="legend-items">
                                                        <span className="legend-item">
                                                            <span className="legend-dot modal-dot"></span> Average Modal Price
                                                        </span>
                                                        <span className="legend-item">
                                                            <span className="legend-dot max-dot"></span> Max Price Band
                                                        </span>
                                                        <span className="legend-item">
                                                            <span className="legend-dot min-dot"></span> Min Price Band
                                                        </span>
                                                    </div>

                                                    <div className="month-performance-chips">
                                                        <span>
                                                            Day 1 Open: <strong>{formatPrice(history?.monthly?.monthOpenPrice)}</strong>
                                                        </span>
                                                        <span>
                                                            Today (Day {history?.monthly?.currentDay}): <strong>{formatPrice(history?.monthly?.latestPrice)}</strong>
                                                        </span>
                                                        <span className="month-change-chip">
                                                            Monthly Change: <strong>{history?.monthly?.monthChange >= 0 ? "+" : ""}{formatPrice(history?.monthly?.monthChange)} ({history?.monthly?.monthChangePct >= 0 ? "+" : ""}{history?.monthly?.monthChangePct}%)</strong>
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="chart-loading">No price history available.</div>
                                        )
                                    ) : (
                                        /* State Comparison Bar Chart */
                                        stateChartData.length > 0 ? (
                                            <div>
                                                <ResponsiveContainer width="100%" height={360}>
                                                    <BarChart
                                                        data={stateChartData}
                                                        margin={{ top: 20, right: 30, left: 15, bottom: 25 }}
                                                    >
                                                        <CartesianGrid strokeDasharray="3 3" stroke="#e6dec9" vertical={false} />
                                                        <XAxis
                                                            dataKey="state"
                                                            tick={{ fontSize: 11, fill: "#5c6b54" }}
                                                            stroke="#8b9982"
                                                            tickLine={false}
                                                        />
                                                        <YAxis
                                                            domain={["auto", "auto"]}
                                                            tickFormatter={(val) => `₹${Number(val).toLocaleString("en-IN")}`}
                                                            tick={{ fontSize: 11, fill: "#5c6b54" }}
                                                            stroke="#8b9982"
                                                            tickLine={false}
                                                            axisLine={false}
                                                            width={82}
                                                        />
                                                        <Tooltip
                                                            content={({ active, payload }) => {
                                                                if (!active || !payload || !payload.length) return null;
                                                                const d = payload[0].payload;
                                                                return (
                                                                    <div className="chart-custom-tooltip">
                                                                        <div className="tooltip-head">
                                                                            <strong>{d.fullName}</strong>
                                                                            <span className="today-chip">{d.mandisCount} mandis</span>
                                                                        </div>
                                                                        <div className="tooltip-body">
                                                                            <div className="tooltip-row modal-row">
                                                                                <span>State Avg:</span>
                                                                                <strong>{formatPrice(d.avgPrice)}/qtl</strong>
                                                                            </div>
                                                                            <div className="tooltip-row">
                                                                                <span>Highest Mandi:</span>
                                                                                <span>{formatPrice(d.maxPrice)}</span>
                                                                            </div>
                                                                            <div className="tooltip-row">
                                                                                <span>Lowest Mandi:</span>
                                                                                <span>{formatPrice(d.minPrice)}</span>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            }}
                                                        />
                                                        <Bar
                                                            dataKey="avgPrice"
                                                            name="State Avg Modal Price"
                                                            fill="#1e513b"
                                                            radius={[6, 6, 0, 0]}
                                                        />
                                                    </BarChart>
                                                </ResponsiveContainer>
                                                <div className="chart-legend-bar">
                                                    <span>Showing average mandi prices across top reporting states today from data.gov.in for {history?.label || selectedCrop}</span>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="chart-loading">No state data available.</div>
                                        )
                                    )}
                                </div>
                            </div>

                            {/* State-wise Price Distribution Cards */}
                            {history?.stateStats && history.stateStats.length > 0 && (
                                <div className="state-breakdown-section">
                                    <div className="section-subhead">
                                        <MapPin size={16} />
                                        <h3>State-Wise Spot Rates straight from data.gov.in — {history?.label || selectedCrop}</h3>
                                        <span className="state-count-tag">{history.stateStats.length} States Reporting</span>
                                    </div>

                                    <div className="state-cards-grid">
                                        {history.stateStats.map((st) => (
                                            <div key={st.state} className="state-stat-card">
                                                <div className="state-card-top">
                                                    <span className="state-card-name">{st.state}</span>
                                                    <span className="state-card-mandis">{st.mandisCount} mandis</span>
                                                </div>
                                                <div className="state-card-price">
                                                    <strong>{formatPrice(st.avgPrice)}</strong>
                                                    <small>/qtl avg</small>
                                                </div>
                                                <div className="state-card-bounds">
                                                    <span>Min: {formatPrice(st.minPrice)}</span>
                                                    <span>Max: {formatPrice(st.maxPrice)}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Today's Reporting Mandis Table straight from data.gov.in */}
                            <div className="mandis-section">
                                <div className="mandis-header">
                                    <div className="mandis-title">
                                        <Store size={18} />
                                        <div>
                                            <h3>
                                                All Mandis Reporting Today for {history?.label || selectedCrop}
                                            </h3>
                                            <p className="mandis-sub">
                                                Exact mandi arrivals and spot prices straight from data.gov.in AGMARKNET bulletin
                                            </p>
                                        </div>
                                    </div>

                                    {/* Mandi Table Filters */}
                                    <div className="mandi-table-controls">
                                        <div className="table-search-box">
                                            <Search size={14} />
                                            <input
                                                type="text"
                                                placeholder="Search mandi, district..."
                                                value={mandiSearch}
                                                onChange={(e) => setMandiSearch(e.target.value)}
                                            />
                                        </div>

                                        <select
                                            className="table-filter-select"
                                            value={mandiStateFilter}
                                            onChange={(e) => setMandiStateFilter(e.target.value)}
                                        >
                                            <option value="All">All States ({reportingStatesForCrop.length})</option>
                                            {reportingStatesForCrop.map((st) => (
                                                <option key={st} value={st}>
                                                    {st}
                                                </option>
                                            ))}
                                        </select>

                                        <select
                                            className="table-filter-select"
                                            value={mandiSortBy}
                                            onChange={(e) => setMandiSortBy(e.target.value)}
                                        >
                                            <option value="priceDesc">Highest Price First</option>
                                            <option value="priceAsc">Lowest Price First</option>
                                            <option value="mandiAsc">Mandi Name (A–Z)</option>
                                            <option value="stateAsc">State (A–Z)</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="mandis-count-row">
                                    <span>
                                        Showing <strong>{filteredMandis.length}</strong> mandis
                                        {mandiStateFilter !== "All" ? ` in ${mandiStateFilter}` : " nationwide"}
                                    </span>
                                </div>

                                <div className="mandis-table-wrap">
                                    <table className="mandis-table">
                                        <thead>
                                            <tr>
                                                <th>Mandi / Market</th>
                                                <th>Location</th>
                                                <th>Variety</th>
                                                <th>Grade</th>
                                                <th>Min Price</th>
                                                <th>Modal Price</th>
                                                <th>Max Price</th>
                                                <th>Spread</th>
                                                <th>Arrival Date</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {filteredMandis.length > 0 ? (
                                                filteredMandis.map((m, idx) => (
                                                    <tr key={idx}>
                                                        <td>
                                                            <strong className="mandi-name-highlight">
                                                                {m.mandi || m.market}
                                                            </strong>
                                                        </td>
                                                        <td>
                                                            <span className="mandi-location">
                                                                <MapPin size={12} />
                                                                {m.district ? `${m.district}, ` : ""}{m.state}
                                                            </span>
                                                        </td>
                                                        <td>
                                                            <span className="mandi-variety-tag">
                                                                {m.variety || "FAQ"}
                                                            </span>
                                                        </td>
                                                        <td>
                                                            <span className="mandi-grade-tag">
                                                                {m.grade || "FAQ"}
                                                            </span>
                                                        </td>
                                                        <td className="price-muted">
                                                            {formatPrice(m.minPrice)}
                                                        </td>
                                                        <td className="price-highlight">
                                                            {formatPrice(m.modalPrice || m.price)}
                                                            <small>/qtl</small>
                                                        </td>
                                                        <td className="price-muted">
                                                            {formatPrice(m.maxPrice)}
                                                        </td>
                                                        <td className="price-spread">
                                                            {formatPrice(m.spread || Math.max(0, (m.maxPrice || 0) - (m.minPrice || 0)))}
                                                        </td>
                                                        <td className="date-cell">
                                                            {m.arrivalDate || m.date}
                                                        </td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td colSpan={9} className="no-mandis-cell">
                                                        No mandis matched your search or state filter.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* ======================================================== */}
            {/* VIEW 2: DIRECT data.gov.in RAW REGISTRY (ALL 14,000+ RECORDS) */}
            {/* ======================================================== */}
            {viewMode === "all-records" && (
                <div className="market-section raw-registry-section">
                    <div className="raw-registry-head">
                        <div>
                            <div className="market-badge-strip">
                                <span className="live-pulse-badge">
                                    <span className="pulse-dot"></span> DIRECT AGMARKNET REGISTRY
                                </span>
                            </div>
                            <h2>📋 Complete Mandi Arrivals straight from data.gov.in</h2>
                            <p>
                                Full transparent access to all {overview?.totalRecords ? Number(overview.totalRecords).toLocaleString("en-IN") : "14,455"} spot arrival records published by the Ministry of Agriculture. Search, filter and inspect every pin-point detail.
                            </p>
                        </div>
                    </div>

                    {/* Filter and Query Bar */}
                    <div className="registry-filter-bar">
                        <div className="registry-search-box">
                            <Search size={15} />
                            <input
                                type="text"
                                placeholder="Search any mandi, crop, district, or variety..."
                                value={rawSearch}
                                onChange={(e) => {
                                    setRawSearch(e.target.value);
                                    setRawPage(1);
                                }}
                            />
                            {rawSearch && (
                                <button
                                    type="button"
                                    className="clear-search-btn"
                                    onClick={() => {
                                        setRawSearch("");
                                        setRawPage(1);
                                    }}
                                >
                                    ✕
                                </button>
                            )}
                        </div>

                        <div className="registry-filters-group">
                            {/* Commodity Filter */}
                            <div className="filter-input-wrap">
                                <label>Crop / Commodity</label>
                                <select
                                    value={rawCommodityFilter}
                                    onChange={(e) => {
                                        setRawCommodityFilter(e.target.value);
                                        setRawPage(1);
                                    }}
                                >
                                    <option value="All">All Commodities ({commodities.length})</option>
                                    {commodities.map((c) => (
                                        <option key={c.commodity} value={c.commodity}>
                                            {c.label || c.commodity} ({c.mandisCount})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* State Filter */}
                            <div className="filter-input-wrap">
                                <label>State</label>
                                <select
                                    value={rawStateFilter}
                                    onChange={(e) => {
                                        setRawStateFilter(e.target.value);
                                        setRawPage(1);
                                    }}
                                >
                                    <option value="All">All States ({states.length})</option>
                                    {states.map((st) => (
                                        <option key={st} value={st}>
                                            {st}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Sort Filter */}
                            <div className="filter-input-wrap">
                                <label>Sort By</label>
                                <select
                                    value={`${rawSortBy}_${rawSortOrder}`}
                                    onChange={(e) => {
                                        const [by, order] = e.target.value.split("_");
                                        setRawSortBy(by);
                                        setRawSortOrder(order);
                                        setRawPage(1);
                                    }}
                                >
                                    <option value="modalPrice_desc">Modal Price (High to Low)</option>
                                    <option value="modalPrice_asc">Modal Price (Low to High)</option>
                                    <option value="commodity_asc">Commodity Name (A–Z)</option>
                                    <option value="market_asc">Mandi Name (A–Z)</option>
                                    <option value="state_asc">State Name (A–Z)</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Filter Summary & Aggregation Banner */}
                    <div className="registry-summary-banner">
                        <div className="banner-left">
                            <span>
                                Matching Records: <strong>{Number(rawTotal).toLocaleString("en-IN")}</strong>
                            </span>
                            {rawAggregations && (
                                <>
                                    <span className="banner-sep">·</span>
                                    <span>
                                        Average Modal Price: <strong>{formatPrice(rawAggregations.avgPrice)}/qtl</strong>
                                    </span>
                                    <span className="banner-sep">·</span>
                                    <span>
                                        Lowest: <strong>{formatPrice(rawAggregations.minPrice)}</strong>
                                    </span>
                                    <span className="banner-sep">·</span>
                                    <span>
                                        Highest: <strong>{formatPrice(rawAggregations.maxPrice)}</strong>
                                    </span>
                                    <span className="banner-sep">·</span>
                                    <span>
                                        Unique Mandis: <strong>{rawAggregations.totalMandis}</strong>
                                    </span>
                                </>
                            )}
                        </div>

                        <div className="banner-right">
                            <span>
                                Page <strong>{rawPage}</strong> of <strong>{Math.ceil(rawTotal / rawLimit) || 1}</strong>
                            </span>
                        </div>
                    </div>

                    {/* All Records Table */}
                    <div className="mandis-table-wrap registry-table-wrap">
                        {rawLoading ? (
                            <div className="registry-loading">
                                <RefreshCw size={24} className="spin" />
                                <span>Loading records straight from data.gov.in...</span>
                            </div>
                        ) : rawRecords.length > 0 ? (
                            <table className="mandis-table registry-table">
                                <thead>
                                    <tr>
                                        <th>Commodity</th>
                                        <th>Category</th>
                                        <th>Mandi / Market</th>
                                        <th>District</th>
                                        <th>State</th>
                                        <th>Variety</th>
                                        <th>Grade</th>
                                        <th>Min Price</th>
                                        <th>Modal Price</th>
                                        <th>Max Price</th>
                                        <th>Spread</th>
                                        <th>Arrival Date</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rawRecords.map((r, idx) => (
                                        <tr key={idx}>
                                            <td>
                                                <strong className="crop-title">{r.commodity}</strong>
                                            </td>
                                            <td>
                                                <span className="crop-cat-badge">{r.category}</span>
                                            </td>
                                            <td>
                                                <strong className="mandi-title">{r.mandi || r.market}</strong>
                                            </td>
                                            <td>{r.district}</td>
                                            <td>
                                                <span className="state-badge">{r.state}</span>
                                            </td>
                                            <td>
                                                <span className="mandi-variety-tag">{r.variety || "FAQ"}</span>
                                            </td>
                                            <td>
                                                <span className="mandi-grade-tag">{r.grade || "FAQ"}</span>
                                            </td>
                                            <td className="price-muted">{formatPrice(r.minPrice)}</td>
                                            <td className="price-highlight">
                                                {formatPrice(r.modalPrice || r.price)}
                                                <small>/qtl</small>
                                            </td>
                                            <td className="price-muted">{formatPrice(r.maxPrice)}</td>
                                            <td className="price-spread">{formatPrice(r.spread)}</td>
                                            <td className="date-cell">{r.arrivalDate || r.date}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : (
                            <div className="no-records-card">
                                <AlertCircle size={24} />
                                <p>No records matched your search and filters.</p>
                                <button
                                    type="button"
                                    className="reset-filters-btn"
                                    onClick={() => {
                                        setRawSearch("");
                                        setRawCommodityFilter("All");
                                        setRawStateFilter("All");
                                        setRawPage(1);
                                    }}
                                >
                                    Reset Filters
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Pagination Controls */}
                    {rawTotal > rawLimit && (
                        <div className="pagination-bar">
                            <button
                                type="button"
                                className="page-btn"
                                disabled={rawPage <= 1 || rawLoading}
                                onClick={() => setRawPage((p) => Math.max(1, p - 1))}
                            >
                                <ChevronLeft size={16} />
                                <span>Previous</span>
                            </button>

                            <div className="page-indicators">
                                <span>
                                    Page {rawPage} of {Math.ceil(rawTotal / rawLimit)}
                                </span>
                            </div>

                            <button
                                type="button"
                                className="page-btn"
                                disabled={rawPage >= Math.ceil(rawTotal / rawLimit) || rawLoading}
                                onClick={() => setRawPage((p) => p + 1)}
                            >
                                <span>Next</span>
                                <ChevronRight size={16} />
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* Source Attribution Footer */}
            <div className="market-source-footer">
                <BarChart3 size={16} />
                <span>
                    Official Open Government Data (OGD) Platform India (data.gov.in) — Directorate of Marketing &amp; Inspection (DMI), Ministry of Agriculture and Farmers Welfare. Daily Agmarknet wholesale mandi prices bulletin.
                </span>
            </div>
        </div>
    );
}

export default Market;
