"use client";

import NeuralUniverse from "./components/background/NeuralUniverse";
import NoiseOverlay from "./components/background/NoiseOverlay";
import Navbar from "./components/layout/Navbar";
import SectionDivider from "./components/layout/SectionDivider";
import Reveal from "./components/layout/Reveal";

import Activity from "./components/sections/Activity";
import About from "./components/sections/About";
import Contact from "./components/sections/Contact";
import Tech from "./components/sections/Tech";

import FeaturedProjects from "./components/projects/FeaturedProjects";
import SystemsLab from "./components/sections/SystemsLab";
import ResearchLab from "./components/sections/ResearchLab";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";

/* =========================================
   TYPES
========================================= */

type Repo = {
  id: number;
  name: string;
  description: string;
  html_url: string;
  language: string;
  stargazers_count: number;
};

/* =========================================
   HOME
========================================= */

export default function Home() {
  /* =====================================
     QUICK LINKS
  ===================================== */

  const quickLinks = [
    {
      title: "Resume",
      desc: "View / Download",
      href: "/resume.pdf",
    },
    {
      title: "GitHub",
      desc: "Explore my code",
      href: "https://github.com/ZeroDawnDev",
    },
    {
      title: "Projects",
      desc: "Featured work",
      href: "#projects",
    },
    {
      title: "Contact",
      desc: "Let's connect",
      href: "#contact",
    },
  ];

  /* =====================================
     GITHUB API
  ===================================== */

  const [repos, setRepos] = useState<Repo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchRepos() {
      try {
        const res = await fetch("/api/repos");

        if (!res.ok) {
          throw new Error(`GitHub API returned ${res.status}`);
        }

        const data = await res.json();

        if (Array.isArray(data)) {
          setRepos(data);
        } else {
          console.error("GitHub API Error:", data);
          setRepos([]);
        }
      } catch (err) {
        console.error("GitHub fetch failed:", err);
        setRepos([]);
      } finally {
        setLoading(false);
      }
    }

    fetchRepos();
  }, []);

  /* =====================================
     RENDER
  ===================================== */

  return (
    <main
      className="
        relative
        isolate
        min-h-screen
        overflow-x-hidden
        bg-black
        text-white
      "
    >
      {/* =================================
          BACKGROUND LAYER
      ================================= */}

      <div
        aria-hidden="true"
        className="
          pointer-events-none
          fixed
          inset-0
          z-0
          overflow-hidden
        "
      >
        {/* Base background */}

        <div className="absolute inset-0 bg-black" />

        {/* Main atmospheric gradient */}

        <div
          className="
            absolute
            inset-0
            bg-[linear-gradient(to_bottom,rgba(0,0,0,0.98),rgba(6,0,10,1))]
          "
        />

        {/* Left atmospheric lighting */}

        <div
          className="
            absolute
            inset-0
            bg-[radial-gradient(ellipse_at_15%_45%,rgba(124,58,237,0.07),transparent_55%)]
          "
        />

        {/* Right atmospheric lighting */}

        <div
          className="
            absolute
            inset-0
            bg-[radial-gradient(ellipse_at_80%_40%,rgba(124,58,237,0.10),transparent_55%)]
          "
        />

        {/* Lower atmosphere */}

        <div
          className="
            absolute
            inset-0
            bg-[radial-gradient(ellipse_at_50%_100%,rgba(76,0,130,0.10),transparent_55%)]
          "
        />

        {/* Animated neural universe */}

        <NeuralUniverse />
      </div>

      {/* =================================
          NOISE / TEXTURE LAYER
      ================================= */}

      <div
        aria-hidden="true"
        className="
          pointer-events-none
          fixed
          inset-0
          z-[1]
          overflow-hidden
        "
      >
        <NoiseOverlay />
      </div>

      {/* =================================
          FOREGROUND CONTENT
      ================================= */}

      <div className="relative z-10">
        <Navbar />

        {/* =================================
            HERO
        ================================= */}

        <Reveal>
          <section
            id="home"
            data-neural-section="hero"
            className="
              relative
              min-h-screen
              flex
              items-center
              px-6
              pt-20
              pb-16
              scroll-mt-24
            "
          >
            <div
              className="
                max-w-7xl
                mx-auto
                grid
                lg:grid-cols-2
                gap-12
                lg:gap-16
                items-center
                w-full
              "
            >
              {/* LEFT SIDE */}

              <div className="relative z-10 flex flex-col items-start">
                {/* Eyebrow */}

                <p
                  className="
                    text-purple-400/70
                    tracking-[0.45em]
                    text-xs
                    mb-3
                  "
                >
                  ᚨ ᚱ ᚲ ᛞ ᛟ ᚹ
                </p>

                {/* ZeroDawn Logo */}

                <motion.img
                  initial={{
                    opacity: 0,
                    y: 25,
                  }}
                  animate={{
                    opacity: 1,
                    y: 0,
                  }}
                  transition={{
                    duration: 0.8,
                  }}
                  src="/hlogo.png"
                  alt="ZERODAWNDEV"
                  className="
                    w-130
                    max-w-full
                    object-contain
                  "
                />

                {/* Title */}

                <h2
                  className="
                    mt-1
                    text-xl
                    md:text-2xl
                    tracking-[0.18em]
                    text-purple-400
                  "
                >
                  AI ENGINEER & DEVELOPER
                </h2>

                {/* Description */}

                <p
                  className="
                    mt-4
                    max-w-130
                    text-gray-400
                    text-base
                    md:text-lg
                    leading-relaxed
                  "
                >
                  Building intelligent systems,
                  neural interfaces,
                  AI powered experiences,
                  immersive web technologies,
                  and futuristic digital products.
                </p>

                {/* QUICK LINKS */}

                <div
                  className="
                    flex
                    flex-wrap
                    gap-4
                    mt-8
                  "
                >
                  {quickLinks.map((item) => (
                    <a
                      key={item.title}
                      href={item.href}
                      target={
                        item.href.startsWith("http")
                          ? "_blank"
                          : undefined
                      }
                      rel={
                        item.href.startsWith("http")
                          ? "noopener noreferrer"
                          : undefined
                      }
                      className="
                        px-5
                        py-3
                        rounded-2xl
                        border
                        border-purple-500/10
                        bg-white/3
                        backdrop-blur-md
                        hover:border-purple-500/30
                        hover:bg-purple-500/[0.07]
                        transition-all
                        duration-300
                      "
                    >
                      <div className="text-sm font-medium">
                        {item.title}
                      </div>

                      <div className="text-xs text-gray-500 mt-1">
                        {item.desc}
                      </div>
                    </a>
                  ))}
                </div>
              </div>

              {/* RIGHT SIDE — NEURAL NETWORK */}

              <div
                className="
                  relative
                  flex
                  justify-center
                  items-center
                  min-w-0
                "
              >
                <div
                  className="
                    relative
                    w-full
                    max-w-175
                    flex
                    items-center
                    justify-center
                  "
                >
                  {/* NeuralScene intentionally disabled */}
                </div>
              </div>
            </div>
          </section>
        </Reveal>

        {/* =================================
            ABOUT
        ================================= */}

        <div data-neural-section="about">
          <SectionDivider title="ABOUT" />
          <About />
        </div>

        {/* =================================
            SYSTEMS LAB
        ================================= */}

        <div data-neural-section="systems">
          <SectionDivider title="SYSTEMS LAB" />
          <SystemsLab />
        </div>

        {/* =================================
            RESEARCH LAB
        ================================= */}

        <div data-neural-section="research">
          <SectionDivider title="RESEARCH LAB" />
          <ResearchLab />
        </div>

        {/* =================================
            FEATURED PROJECTS
        ================================= */}

        <div data-neural-section="projects">
          <SectionDivider title="FEATURED PROJECTS" />
          <FeaturedProjects />
        </div>

        {/* =================================
            GITHUB PROJECTS
        ================================= */}

        <div data-neural-section="projects">
          <SectionDivider title="PROJECTS" />

          <Reveal delay={0.2}>
            <section
              id="projects"
              className="
                relative
                px-6
                pb-24
                scroll-mt-24
              "
            >
              <div className="max-w-7xl mx-auto">
                <h2
                  className="
                    text-purple-400
                    tracking-[0.35em]
                    text-sm
                    mb-10
                  "
                >
                  LIVE GITHUB PROJECTS
                </h2>

                {/* LOADING */}

                {loading && (
                  <div className="text-gray-500">
                    Loading repositories...
                  </div>
                )}

                {/* REPOSITORIES */}

                {!loading && repos.length > 0 && (
                  <div
                    className="
                      grid
                      md:grid-cols-2
                      xl:grid-cols-4
                      gap-6
                    "
                  >
                    {repos.map((repo) => (
                      <motion.a
                        key={repo.id}
                        href={repo.html_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        whileHover={{
                          y: -5,
                        }}
                        className="
                          group
                          relative
                          p-7
                          rounded-3xl
                          bg-white/2
                          border
                          border-purple-500/10
                          backdrop-blur-xl
                          hover:border-purple-500/30
                          transition
                          overflow-hidden
                        "
                      >
                        {/* Hover atmosphere */}

                        <div
                          className="
                            absolute
                            inset-0
                            opacity-0
                            group-hover:opacity-100
                            transition
                            bg-[radial-gradient(circle_at_center,rgba(168,85,247,0.15),transparent_70%)]
                          "
                        />

                        <div className="relative z-10">
                          <h3
                            className="
                              text-xl
                              font-semibold
                              text-white
                            "
                          >
                            {repo.name}
                          </h3>

                          <p
                            className="
                              mt-3
                              text-gray-400
                              text-sm
                              leading-relaxed
                              min-h-15
                            "
                          >
                            {repo.description ||
                              "No description provided."}
                          </p>

                          <div
                            className="
                              mt-5
                              flex
                              items-center
                              justify-between
                              text-xs
                              text-gray-500
                            "
                          >
                            <span>
                              {repo.language || "Code"}
                            </span>

                            <span>
                              ★ {repo.stargazers_count}
                            </span>
                          </div>
                        </div>
                      </motion.a>
                    ))}
                  </div>
                )}

                {/* EMPTY STATE */}

                {!loading && repos.length === 0 && (
                  <div
                    className="
                      rounded-2xl
                      border
                      border-purple-500/10
                      bg-white/2
                      p-8
                      text-gray-500
                    "
                  >
                    Unable to load repositories right now.

                    <a
                      href="https://github.com/ZeroDawnDev"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="
                        block
                        mt-4
                        text-purple-400
                        hover:text-purple-300
                        transition
                      "
                    >
                      Explore GitHub →
                    </a>
                  </div>
                )}
              </div>
            </section>
          </Reveal>
        </div>

        {/* =================================
            CONTRIBUTION ACTIVITY
        ================================= */}

        <div data-neural-section="activity">
          <Activity />
        </div>

        {/* =================================
            TECH STACK
        ================================= */}

        <div data-neural-section="tech">
          <SectionDivider title="TECH STACK" />
          <Tech />
        </div>

        {/* =================================
            CONTACT
        ================================= */}

        <div data-neural-section="contact">
          <SectionDivider title="CONTACT" />
          <Contact />
        </div>
      </div>
    </main>
  );
}