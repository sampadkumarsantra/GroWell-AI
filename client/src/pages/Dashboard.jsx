import { lazy, Suspense, useEffect, useState } from "react";

import Header from "../components/Header/Header";
import Sidebar from "../components/Sidebar/Sidebar";
import Chat from "../components/Chat/Chat";
import GrowthJourney from "../components/GrowthJourney/GrowthJourney";

/*
 * Only the chat is in the initial bundle. Every other page is
 * split into its own chunk so the first paint does not wait for
 * the 300 KB crop library or the soil forms.
 */
const Weather = lazy(() => import("../components/Weather/Weather"));
const Market = lazy(() => import("../pages/Market"));
const CropDiagnosis = lazy(() => import("./CropDiagnosis"));
const SoilHealth = lazy(() => import("./SoilHealth"));
const Library = lazy(() => import("./Library"));
const Settings = lazy(() => import("./Settings"));
const Premium = lazy(() => import("./Premium"));
const About = lazy(() => import("./About"));
const Terms = lazy(() => import("./Terms"));
const Privacy = lazy(() => import("./Privacy"));
const Support = lazy(() => import("./Support"));

import "./Dashboard.css";

function Dashboard({ user, onLogout }) {
    const [activePage, setActivePage] = useState("Chat");
    const [visitedPages, setVisitedPages] = useState(() => new Set(["Chat"]));

    useEffect(() => {
        setVisitedPages((prev) => {
            if (prev.has(activePage)) return prev;
            const next = new Set(prev);
            next.add(activePage);
            return next;
        });

        // Trigger a resize event so responsive charts (Recharts) re-measure when a tab becomes visible again.
        const raf = requestAnimationFrame(() => {
            window.dispatchEvent(new Event("resize"));
        });
        return () => cancelAnimationFrame(raf);
    }, [activePage]);

    const pages = [
        {
            key: "Chat",
            isChat: true,
            render: () => <Chat user={user} setActivePage={setActivePage} />
        },
        {
            key: "Crop Diagnosis",
            render: () => <CropDiagnosis />
        },
        {
            key: "Weather",
            render: () => <Weather />
        },
        {
            key: "Market",
            render: () => <Market />
        },
        {
            key: "Soil Health",
            render: () => <SoilHealth />
        },
        {
            key: "Journey",
            render: () => (
                <div className="journey-page">
                    <GrowthJourney />
                </div>
            )
        },
        {
            key: "Library",
            render: () => <Library />
        },
        {
            key: "Settings",
            render: () => <Settings setActivePage={setActivePage} />
        },
        {
            key: "Premium",
            render: () => <Premium />
        },
        {
            key: "About",
            render: () => <About />
        },
        {
            key: "Terms",
            render: () => <Terms />
        },
        {
            key: "Privacy",
            render: () => <Privacy />
        },
        {
            key: "Support",
            render: () => <Support />
        }
    ];

    function renderVisitedPages() {
        return pages
            .filter((p) => visitedPages.has(p.key))
            .map((p) => {
                const isActive = activePage === p.key;
                return (
                    <div
                        key={p.key}
                        style={{
                            display: isActive ? (p.isChat ? "flex" : "block") : "none",
                            flexDirection: p.isChat ? "column" : undefined,
                            height: p.isChat ? "100%" : undefined,
                            width: "100%"
                        }}
                    >
                        {p.render()}
                    </div>
                );
            });
    }

    return (
        <div className="dashboard-layout">

            <Sidebar
                activePage={activePage}
                setActivePage={setActivePage}
            />

            <div className="dashboard-main">

                <Header
                    user={user}
                    setActivePage={setActivePage}
                    onLogout={onLogout}
                />

                <main
                    className={
                        "page-container" +
                        (activePage === "Chat"
                            ? " chat-page"
                            : "")
                    }
                >
                    <Suspense
                        fallback={
                            <div
                                className="page-loader"
                                role="status"
                                aria-live="polite"
                            >
                                <span className="page-loader-spinner" />
                                <span>Loading…</span>
                            </div>
                        }
                    >
                        {renderVisitedPages()}
                    </Suspense>
                </main>

            </div>

        </div>
    );
}

export default Dashboard;