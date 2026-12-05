/**
 * MUSIKA — Default Year-in-Review Configuration & Data Schema
 * Grounded, human-written editorial copy paired with custom SVG floating artifacts.
 */

export const DEFAULT_MUSIKA_CONFIG = {
  meta: {
    ownerName: "Alex Rivera",
    year: "2026",
    title: "MUSIKA ’26",
    subtitle: "A Year in Full Volume",
    tagline: "Nine chapters. Nine songs. Every memory pressed to vinyl.",
    defaultAudioMode: "youtube"
  },

  sections: [
    // ==========================================
    // 01. INTRODUCTION
    // ==========================================
    {
      id: "intro",
      number: "01",
      category: "Side A • Track 01",
      title: "Hello, Twenty Twenty-Six.",
      subtitle: "Drop the needle. Here is how my year sounded, felt, and unfolded.",
      type: "intro",
      theme: {
        bg: "#FBF5EC",
        bgGradient: "radial-gradient(circle at 18% 20%, #FFE4CA 0%, #FBF5EC 50%, #EDF2FC 100%)",
        text: "#16131A",
        muted: "#5C5462",
        accent: "#E84E1B",
        accentSecondary: "#2952FF",
        cardBg: "rgba(255, 255, 255, 0.82)",
        borderColor: "rgba(22, 19, 26, 0.13)",
        vinylColor: "#E84E1B"
      },
      track: {
        title: "Youth",
        artist: "Glass Animals",
        album: "How to Be a Human Being",
        searchQuery: "Youth Glass Animals",
        youtubeId: "krQ0JhNX9Iw",
        youtubeIds: ["krQ0JhNX9Iw", "YlIYwk8Sdw4"],
        startSec: 46,
        localSrc: "",
        story: "Warm, nostalgic, and full of life — the exact feeling of looking back at twelve unpredictable, generous months from the top of the hill.",
        lyricQuote: "“I want you to be happy, free to run, get dizzy on caffeine… funny friends that make you laugh.”",
        bpm: 96,
        color: "#E84E1B"
      },
      floatingProps: [
        { kind: "stamp", label: "33⅓ RPM • STEREO", x: 7, y: 17, rot: -8 },
        { kind: "ticket", label: "ADMIT ONE • 2026", x: 84, y: 15, rot: 11 },
        { kind: "doodle-star", label: "SIDE A", x: 11, y: 76, rot: 6 },
        { kind: "doodle-wave", label: "HI-FI PRESSING", x: 83, y: 74, rot: -7 }
      ],
      content: {
        badge: "ANNUAL PRESSING • CAT. NO. MSK-26",
        headlineItalic: "A Year in",
        headlineBold: "Full Volume.",
        bioParagraph: "Three hundred and sixty-five days of quiet mornings, hard-won milestones, late-night playlists, and the people who made the noise worth it.",
        linerIndex: [
          "09 Chapters",
          "09 Soundtracks",
          "33⅓ RPM LP",
          "Scroll or Click to Turn the Page"
        ],
        vibeStickers: [
          "Side A: Growth & Craft",
          "Side B: People & Candid Moments",
          "Recorded Jan – Dec 2026"
        ]
      }
    },

    // ==========================================
    // 02. YEAR IN GOALS
    // ==========================================
    {
      id: "goals",
      number: "02",
      category: "Side A • Track 02",
      title: "Year in Goals",
      subtitle: "The bridge between the plans I wrote down in January and where life actually led by December.",
      type: "goals",
      theme: {
        bg: "#10241D",
        bgGradient: "radial-gradient(circle at 80% 18%, #1F4536 0%, #10241D 58%, #091511 100%)",
        text: "#F3FAF6",
        muted: "#A6C2B4",
        accent: "#EFA055",
        accentSecondary: "#52B788",
        cardBg: "rgba(255, 255, 255, 0.06)",
        borderColor: "rgba(243, 250, 246, 0.14)",
        vinylColor: "#EFA055"
      },
      track: {
        title: "The View Between Villages",
        artist: "Noah Kahan",
        album: "Stick Season",
        searchQuery: "The View Between Villages Noah Kahan",
        youtubeId: "O53pjBjmojQ",
        youtubeIds: ["O53pjBjmojQ", "y819MUCmJmw", "IwmQX_Rrhcg"],
        startSec: 112,
        localSrc: "",
        story: "Because chasing anything meaningful is about standing on that bridge between your old comfort zone and whatever comes next.",
        lyricQuote: "“Passed Alger Brook Road, I'm over the bridge… a minute from home, but I feel so far from it.”",
        bpm: 103,
        color: "#EFA055"
      },
      floatingProps: [
        { kind: "stamp", label: "FIELD LEDGER ’26", x: 2.2, y: 15, rot: -8 },
        { kind: "doodle-star", label: "NORTH", x: 89, y: 18, rot: 11 },
        { kind: "tape-counter", label: "MILE 365", x: 2.2, y: 80, rot: 5 }
      ],
      content: {
        pullQuote: "Eleven promises kept, one still in motion, and two detours that turned out better than the original plan.",
        goals: [
          {
            id: "g1",
            index: "01",
            title: "Put three original pieces of work out into the world",
            category: "Craft",
            status: "crushed",
            statusLabel: "KEPT",
            month: "MAY",
            note: "Stopped hoarding half-finished drafts in private folders and actually hit publish."
          },
          {
            id: "g2",
            index: "02",
            title: "Run a half-marathon under two hours",
            category: "Endurance",
            status: "crushed",
            statusLabel: "KEPT",
            month: "SEPT",
            note: "1:52:14 in steady rain. My knees hated the last three miles, my head loved every second."
          },
          {
            id: "g3",
            index: "03",
            title: "Read 24 books instead of late-night scrolling",
            category: "Habit",
            status: "crushed",
            statusLabel: "26 / 24",
            month: "NOV",
            note: "Leaving my phone charging in the kitchen after 10 PM changed my whole year."
          },
          {
            id: "g4",
            index: "04",
            title: "Give a live talk in front of a room of strangers",
            category: "Courage",
            status: "crushed",
            statusLabel: "KEPT",
            month: "JULY",
            note: "Hands shook for the first ninety seconds, then found my rhythm and had the best conversations afterwards."
          },
          {
            id: "g5",
            index: "05",
            title: "Hold a 15-minute conversation in Japanese",
            category: "Language",
            status: "progress",
            statusLabel: "IN MOTION",
            month: "ONGOING",
            note: "Nine months of daily practice. Still stumble over past-tense verbs, but I can order dinner and make people laugh."
          },
          {
            id: "g6",
            index: "06",
            title: "Solo-build a subscription app → Chose client studio work",
            category: "Detour",
            status: "pivot",
            statusLabel: "PLOT TWIST",
            month: "AUG",
            note: "Realized working closely with small creative teams brought me far more energy than forcing a solo product."
          }
        ]
      }
    },

    // ==========================================
    // 03. YEAR IN MUSIC
    // ==========================================
    {
      id: "music",
      number: "03",
      category: "Side A • Track 03",
      title: "Year in Music",
      subtitle: "The records that lived in my headphones through early trains, long walks, and late nights.",
      type: "music",
      theme: {
        bg: "#0D0B14",
        bgGradient: "radial-gradient(circle at 22% 22%, #261142 0%, #0D0B14 58%, #07060A 100%)",
        text: "#FAF8FF",
        muted: "#B2A6C7",
        accent: "#C8F526",
        accentSecondary: "#FF2A85",
        cardBg: "rgba(255, 255, 255, 0.06)",
        borderColor: "rgba(200, 245, 38, 0.2)",
        vinylColor: "#C8F526"
      },
      track: {
        title: "Cautionary Tales",
        artist: "Jon Bellion",
        album: "Glory Sound Prep",
        searchQuery: "Cautionary Tales Jon Bellion",
        youtubeId: "Yb5GCnT_dFA",
        youtubeIds: ["Yb5GCnT_dFA", "nLzi9j95648"],
        startSec: 48,
        localSrc: "",
        story: "Punchy pocket drums, warm guitar riffs, and vivid storytelling — the one track I never skipped once all year.",
        lyricQuote: "“Did he slay the dragon, did he get the throne? Did he die in vain, or did he make it home?”",
        bpm: 98,
        color: "#C8F526"
      },
      floatingProps: [
        { kind: "tape-counter", label: "68,420 MIN", x: 2.5, y: 12, rot: -8 },
        { kind: "doodle-wave", label: "HEAVY ROTATION", x: 87, y: 13, rot: 10 },
        { kind: "stamp", label: "SIDE A / B", x: 2.5, y: 84, rot: 6 }
      ],
      content: {
        stats: [
          { label: "Time With Headphones On", value: "68,420 min", sub: "Roughly 47 full days of music" },
          { label: "Genres Explored", value: "312 genres", sub: "Your calves must be sore from jumping around" },
          { label: "Favorite Listening Hour", value: "11:00 PM", sub: "When the house finally goes quiet" }
        ],
        topTracks: [
          {
            rank: "A1",
            title: "Cautionary Tales",
            artist: "Jon Bellion",
            plays: "364 plays",
            vibe: "On Repeat",
            storyNote: "First played in February. Never skipped once all year.",
            color: "#C8F526",
            searchQuery: "Cautionary Tales Jon Bellion",
            youtubeId: "Yb5GCnT_dFA",
            startSec: 48
          },
          {
            rank: "A2",
            title: "The Boy Who Played the Harp",
            artist: "Dave",
            plays: "348 plays",
            vibe: "Late Night",
            storyNote: "Played 19 times in a single day. Variety? Overrated.",
            color: "#38BDF8",
            searchQuery: "The Boy Who Played the Harp Dave",
            youtubeId: "CNdyxgi2ZfU",
            startSec: 52
          },
          {
            rank: "A3",
            title: "Youth",
            artist: "Glass Animals",
            plays: "312 plays",
            vibe: "Golden Hour",
            storyNote: "In July, this was your #1 — a month-long theme song.",
            color: "#E84E1B",
            searchQuery: "Youth Glass Animals",
            youtubeId: "krQ0JhNX9Iw",
            startSec: 46
          },
          {
            rank: "B1",
            title: "The View Between Villages",
            artist: "Noah Kahan",
            plays: "289 plays",
            vibe: "Long Drives",
            storyNote: "Highway soundtrack for every twilight drive home.",
            color: "#52B788",
            searchQuery: "The View Between Villages Noah Kahan",
            youtubeId: "O53pjBjmojQ",
            startSec: 112
          },
          {
            rank: "B2",
            title: "My Way",
            artist: "Frank Sinatra",
            plays: "184 plays",
            vibe: "Finish Line",
            storyNote: "Queued up right after every big ship and milestone.",
            color: "#F59E0B",
            searchQuery: "My Way Frank Sinatra",
            youtubeId: "6pcwq2usV7Y",
            startSec: 72
          }
        ],
        topArtists: ["Jon Bellion", "Dave", "Glass Animals", "Noah Kahan", "Frank Sinatra"],
        topArtistCards: [
          {
            rank: 1,
            rankLabel: "1ST TOP ARTIST",
            name: "Jon Bellion",
            topFanPct: "0.1%",
            minutes: "4,820 min",
            serial: "802",
            finish: "iridescent",
            topSong: "Cautionary Tales",
            searchQuery: "Cautionary Tales Jon Bellion",
            youtubeId: "Yb5GCnT_dFA",
            startSec: 48,
            note: "Pocket drums, warm synth brass, and storybook lyrics that carried every studio sprint from winter through December."
          },
          {
            rank: 2,
            rankLabel: "2ND TOP ARTIST",
            name: "Noah Kahan",
            topFanPct: "0.5%",
            minutes: "3,410 min",
            serial: "724",
            finish: "obsidian",
            topSong: "The View Between Villages",
            searchQuery: "The View Between Villages Noah Kahan",
            youtubeId: "O53pjBjmojQ",
            startSec: 112,
            note: "The bridge between leaving an old chapter behind and growing into the next — played on repeat on rainy evenings."
          },
          {
            rank: 3,
            rankLabel: "3RD TOP ARTIST",
            name: "Dave",
            topFanPct: "0.5%",
            minutes: "2,980 min",
            serial: "786",
            finish: "iridescent",
            topSong: "The Boy Who Played the Harp",
            searchQuery: "The Boy Who Played the Harp Dave",
            youtubeId: "CNdyxgi2ZfU",
            startSec: 52,
            note: "Honest penmanship and late-night clarity. The soundtrack to showing up for the people in your corner."
          },
          {
            rank: 4,
            rankLabel: "4TH TOP ARTIST",
            name: "Glass Animals",
            topFanPct: "0.8%",
            minutes: "2,190 min",
            serial: "783",
            finish: "obsidian",
            topSong: "Youth",
            searchQuery: "Youth Glass Animals",
            youtubeId: "krQ0JhNX9Iw",
            startSec: 46,
            note: "Kinetic summer energy and sun-bleached nostalgia whenever the calendar needed a spark."
          },
          {
            rank: 5,
            rankLabel: "5TH TOP ARTIST",
            name: "Frank Sinatra",
            topFanPct: "1%",
            minutes: "1,640 min",
            serial: "718",
            finish: "iridescent",
            topSong: "My Way",
            searchQuery: "My Way Frank Sinatra",
            youtubeId: "6pcwq2usV7Y",
            startSec: 72,
            note: "Classic brass and zero apologies. Proof that great taste outlives every trend cycle."
          }
        ],
        soundDna: {
          listeningAge: "64",
          listeningAgeNote: "Classic vinyl soul — 38 years older than your birth certificate.",
          soundStatus: "Open Relationship",
          soundStatusNote: "Why commit to one sound? 46% of your streams were repeat listens across 312 genres.",
          listeningPlace: "A coastal train at dusk",
          listeningPlaceNote: "Because you paired indie folk anthems with midnight synth-pop.",
          firstSongTitle: "Youth",
          firstSongArtist: "Glass Animals",
          firstSongTime: "On 1 January at 07:51",
          topGenres: ["Folk Pop", "Alt-Pop", "UK Rap", "Indie Folk", "Classic Crooner"]
        }
      }
    },

    // ==========================================
    // 04. YEAR IN LEARNING
    // ==========================================
    {
      id: "learning",
      number: "04",
      category: "Side A • Track 04",
      title: "Year in Learning",
      subtitle: "Dog-eared pages, rabbit holes, and ideas that quietly changed how I work and live.",
      type: "learning",
      theme: {
        bg: "#161436",
        bgGradient: "radial-gradient(circle at 75% 22%, #29205E 0%, #161436 56%, #0D0C20 100%)",
        text: "#F8FAFC",
        muted: "#B4BEE0",
        accent: "#5EEAD4",
        accentSecondary: "#C084FC",
        cardBg: "rgba(255, 255, 255, 0.06)",
        borderColor: "rgba(94, 234, 212, 0.18)",
        vinylColor: "#5EEAD4"
      },
      track: {
        title: "days on end",
        artist: "brenn!",
        album: "days on end",
        searchQuery: "days on end brenn",
        youtubeId: "VgNqyMrlujY",
        youtubeIds: ["VgNqyMrlujY", "mU68tD6i0Io", "gg9clDDHqGw"],
        startSec: 42,
        localSrc: "",
        story: "Getting lost in a good book or a new craft for days on end — the exact acoustic pulse of a curious year.",
        lyricQuote: "“Do the mountains call your name louder than I did? … I could talk to you for days on end.”",
        bpm: 108,
        color: "#5EEAD4"
      },
      floatingProps: [
        { kind: "stamp", label: "MARGIN NOTES", x: 9, y: 18, rot: -8 },
        { kind: "doodle-star", label: "p. 2026", x: 87, y: 19, rot: 10 },
        { kind: "doodle-wave", label: "EXCERPTS", x: 12, y: 78, rot: 6 }
      ],
      content: {
        tabs: [
          {
            id: "skills",
            label: "What I Practiced",
            items: [
              {
                title: "Audio & Motion on the Web",
                badge: "Craft",
                note: "Spent weekends learning how sound, timing, and subtle physics can make a browser page feel like a physical object."
              },
              {
                title: "Writing Clearer Architecture",
                badge: "Engineering",
                note: "Stopped over-engineering on day one. Plain, readable code that you can debug at midnight beats clever abstractions every time."
              },
              {
                title: "Typography & Editorial Layout",
                badge: "Design",
                note: "Studied print magazines and classic Blue Note record sleeves — learned how much work whitespace and contrast do on their own."
              },
              {
                title: "Speaking Without Hiding Behind Slides",
                badge: "Voice",
                note: "Learned to tell the actual story of what went wrong and how we fixed it, instead of presenting a polished victory lap."
              }
            ]
          },
          {
            id: "books",
            label: "Books That Stayed With Me",
            items: [
              {
                title: "The Creative Act: A Way of Being",
                badge: "Rick Rubin",
                note: "“The best work is the work you are genuinely excited about, not the work you think the room expects from you.”"
              },
              {
                title: "Four Thousand Weeks",
                badge: "Oliver Burkeman",
                note: "Cured me of waiting until my inbox is empty before starting the things that actually matter."
              },
              {
                title: "Invisible Cities",
                badge: "Italo Calvino",
                note: "A reminder that every place — and every piece of software — lives in the way it makes people feel."
              },
              {
                title: "Designing Data-Intensive Applications",
                badge: "Martin Kleppmann",
                note: "Re-read with three years more scar tissue; the chapters on simplicity and trade-offs hit twice as hard."
              }
            ]
          },
          {
            id: "lessons",
            label: "Notes to Self",
            items: [
              {
                title: "Taste Beats Speed",
                badge: "Note 01",
                note: "Taking an extra afternoon to get the feeling right is remembered long after nobody cares whether it shipped on Tuesday or Wednesday."
              },
              {
                title: "Protect the Quiet Mornings",
                badge: "Note 02",
                note: "Two distraction-free hours before opening messages is worth more than eight fragmented hours in the afternoon."
              },
              {
                title: "Warmth Is Underrated",
                badge: "Note 03",
                note: "Most tools feel cold and interchangeable. Putting a little personality and care into your work makes people feel at home."
              },
              {
                title: "Share the Process, Keep the Peace",
                badge: "Note 04",
                note: "Show your work generously, but keep the best parts of your life offline with the people who know you best."
              }
            ]
          }
        ]
      }
    },

    // ==========================================
    // 05. PROJECTS
    // ==========================================
    {
      id: "projects",
      number: "05",
      category: "Side A • Track 05",
      title: "Projects",
      subtitle: "Things I built, tinkered with, and saw through to the finish line.",
      type: "projects",
      theme: {
        bg: "#131114",
        bgGradient: "radial-gradient(circle at 25% 18%, #2E191D 0%, #131114 56%, #09080A 100%)",
        text: "#FCF8F2",
        muted: "#C2B5A5",
        accent: "#E5A535",
        accentSecondary: "#D9383A",
        cardBg: "rgba(255, 255, 255, 0.06)",
        borderColor: "rgba(229, 165, 53, 0.22)",
        vinylColor: "#E5A535"
      },
      track: {
        title: "My Way",
        artist: "Frank Sinatra",
        album: "My Way (1969)",
        searchQuery: "My Way Frank Sinatra",
        youtubeId: "6pcwq2usV7Y",
        youtubeIds: ["6pcwq2usV7Y", "qQzdAsjWGPg", "6E2hYDIFDIU", "w019MzRosmk"],
        startSec: 72,
        localSrc: "",
        story: "Every project this year was an exercise in trusting my own taste — skipping the safe template route to build things my own way.",
        lyricQuote: "“I planned each charted course, each careful step along the byway… and more, much more than this, I did it my way.”",
        bpm: 75,
        color: "#E5A535"
      },
      floatingProps: [
        { kind: "stamp", label: "STUDIO ARCHIVE", x: 8, y: 18, rot: -10 },
        { kind: "ticket", label: "CATALOG 01–04", x: 86, y: 20, rot: 11 }
      ],
      content: {
        projects: [
          {
            id: "p1",
            number: "01",
            title: "Musika — Annual Record Template",
            role: "Design & Engineering",
            status: "2026 Release",
            impact: "Open Template",
            description: "Wanted an end-of-year review that felt like flipping through a stack of records rather than reading another wall of bullet points. Built with forced-stage chapters, 1-minute song hooks, and personal Cloudflare D1 accounts.",
            tags: ["HTML / CSS / JS", "Cloudflare Workers", "D1 SQLite", "YouTube & Web Audio"],
            metrics: ["9 Full-Screen Chapters", "1-Min Song Hook Engine", "Multi-User Studio"],
            linkLabel: "Live Right Here"
          },
          {
            id: "p2",
            number: "02",
            title: "Resonance — Tactile Web Experiments",
            role: "Creator",
            status: "Open Source",
            impact: "Community Library",
            description: "A notebook of small interface components where buttons, dials, and cards respond with subtle spring motion and quiet acoustic feedback.",
            tags: ["TypeScript", "Web Audio API", "CSS Springs"],
            metrics: ["14 Interactive Demos", "Zero Dependencies", "Written Over 6 Weekends"],
            linkLabel: "View Notebook ↗"
          },
          {
            id: "p3",
            number: "03",
            title: "Between Villages — Audio Postcard Atlas",
            role: "Design & Code",
            status: "Editorial Feature",
            impact: "Interactive Essay",
            description: "An illustrated map pairing short field recordings — rain on a tin porch, a train crossing at dusk — with short stories submitted by readers.",
            tags: ["Canvas 2D", "Field Recordings", "Editorial Layout"],
            metrics: ["48 Reader Stories", "Field Audio Mixer", "Custom Map Illustrations"],
            linkLabel: "Explore Map ↗"
          },
          {
            id: "p4",
            number: "04",
            title: "Sunday Zine Press",
            role: "Weekend Hack",
            impact: "Print Utility",
            status: "Side Project",
            description: "A tiny browser tool that folds eight photos and a few paragraphs of text into a single printable sheet you can fold into a physical pocket zine.",
            tags: ["CSS Print Layout", "Halftone Filter", "Local-First"],
            metrics: ["Built in 48 Hours", "Single-Sheet Print CSS", "No Account Needed"],
            linkLabel: "Try Printer ↗"
          }
        ]
      }
    },

    // ==========================================
    // 06. YEAR IN IMPACT
    // ==========================================
    {
      id: "impact",
      number: "06",
      category: "Side B • Track 06",
      title: "Year in Impact",
      subtitle: "The work only really counts when it helps someone else find their footing.",
      type: "impact",
      theme: {
        bg: "#0B2632",
        bgGradient: "radial-gradient(circle at 75% 24%, #134457 0%, #0B2632 56%, #06161D 100%)",
        text: "#F2FBF9",
        muted: "#9ECBC3",
        accent: "#FF6F59",
        accentSecondary: "#FFD166",
        cardBg: "rgba(255, 255, 255, 0.06)",
        borderColor: "rgba(255, 209, 102, 0.2)",
        vinylColor: "#FF6F59"
      },
      track: {
        title: "The Boy Who Played the Harp",
        artist: "Dave",
        album: "The Boy Who Played the Harp",
        searchQuery: "The Boy Who Played the Harp Dave",
        youtubeId: "CNdyxgi2ZfU",
        youtubeIds: ["CNdyxgi2ZfU", "AwnfjcDCCmE"],
        startSec: 52,
        localSrc: "",
        story: "Because real impact is about using your gift — your harp — to show up for people, speak honestly, and leave the room warmer than you found it.",
        lyricQuote: "“I sometimes wonder, what would I do in the next generation… lay down my life on the line so my grandkids could live a life that's peaceful.”",
        bpm: 92,
        color: "#FF6F59"
      },
      floatingProps: [
        { kind: "doodle-wave", label: "RIPPLES", x: 9, y: 18, rot: -7 },
        { kind: "stamp", label: "COMMUNITY ’26", x: 86, y: 20, rot: 9 }
      ],
      content: {
        metrics: [
          { number: "38 hrs", unit: "Mentorship", label: "Friday afternoon portfolio & code reviews" },
          { number: "14", unit: "Essays", label: "Long-form notes shared openly on the web" },
          { number: "6", unit: "Gatherings", label: "Small local meetups & study tables hosted" },
          { number: "Countless", unit: "Conversations", label: "Late-night debug calls & coffee catch-ups" }
        ],
        kindWords: [
          {
            quote: "Thank you for sitting with my portfolio for an hour when I was ready to give up. I started my first frontend role in October.",
            author: "Maya L.",
            context: "October note",
            postmark: "OCT ’26"
          },
          {
            quote: "You have a rare way of making complicated technical things feel calm, doable, and genuinely fun to build.",
            author: "Marcus T.",
            context: "After the July workshop",
            postmark: "JUL ’26"
          },
          {
            quote: "Our whole friend group started pairing our annual reflections with songs after seeing the first draft of Musika.",
            author: "Elena K.",
            context: "Voice note",
            postmark: "DEC ’26"
          }
        ]
      }
    },

    // ==========================================
    // 07. FUN (FLOWING GALLERY WITH JUST NOTES)
    // ==========================================
    {
      id: "fun",
      number: "07",
      category: "Side B • Track 07",
      title: "Fun",
      subtitle: "Unscripted side quests, inside jokes, and little scraps of paper I didn't want to lose.",
      type: "fun",
      theme: {
        bg: "#FBF2D5",
        bgGradient: "radial-gradient(circle at 20% 20%, #FDE2EC 0%, #FBF2D5 52%, #E4F4FC 100%)",
        text: "#1D1924",
        muted: "#5E5668",
        accent: "#E8357E",
        accentSecondary: "#0095D9",
        cardBg: "#FFFFFF",
        borderColor: "rgba(29, 25, 36, 0.12)",
        vinylColor: "#E8357E"
      },
      track: {
        title: "Location",
        artist: "Dave ft. Burna Boy",
        album: "Psychodrama",
        searchQuery: "Location Dave Burna Boy",
        youtubeId: "xdrzoCa__tk",
        youtubeIds: ["xdrzoCa__tk", "pdyQ2quCVjI", "JpGKWUdRnXE", "WXUUIjUHbyU"],
        startSec: 20,
        localSrc: "",
        story: "Pure, effortless good vibes. Not everything in a year needs a spreadsheet attached to it — some nights are just for pulling up where your friends are.",
        lyricQuote: "“If you send me the location, then I'll be right there… This year about vacations, flight catching, train taking.”",
        bpm: 110,
        color: "#E8357E"
      },
      floatingProps: [
        { kind: "doodle-star", label: "SIDE QUESTS", x: 8, y: 17, rot: -12 },
        { kind: "stamp", label: "UNSCRIPTED", x: 87, y: 18, rot: 10 }
      ],
      content: {
        notes: [
          {
            id: "n1",
            date: "JAN 14 • 2:15 AM",
            tag: "Road Trip",
            color: "#FFF185",
            rotation: -2.2,
            note: "Drove three hours out of town just to watch a meteor shower from the hood of the car with gas-station hot chocolate."
          },
          {
            id: "n2",
            date: "FEB 22 • SATURDAY",
            tag: "Kitchen",
            color: "#FFD9E8",
            rotation: 1.8,
            note: "Tried folding soup dumplings from scratch. Half of them burst in the steamer and we ate them straight out of the pan anyway."
          },
          {
            id: "n3",
            date: "MAR 30 • LATE",
            tag: "Basement Gig",
            color: "#CCF5DC",
            rotation: -1.6,
            note: "Wandered into a 50-person downstairs jazz room where the trumpet player let the front table call out the encore."
          },
          {
            id: "n4",
            date: "MAY 09 • 6:40 PM",
            tag: "No Map",
            color: "#D8ECFF",
            rotation: 2.5,
            note: "Rented squeaky single-speed bikes with no destination and stumbled into a neighborhood block party with the best tacos of the year."
          },
          {
            id: "n5",
            date: "JUN 21 • SOLSTICE",
            tag: "Off Grid",
            color: "#FFE6B8",
            rotation: -2.0,
            note: "Longest evening of the summer spent by the water with a dead phone battery and a cheap disposable camera."
          },
          {
            id: "n6",
            date: "AUG 04 • 11:30 PM",
            tag: "Tabletop",
            color: "#EAD8FF",
            rotation: 1.5,
            note: "The four-hour board game truce betrayal of August is still being argued about in the group chat four months later."
          },
          {
            id: "n7",
            date: "SEP 19 • RAINY DAY",
            tag: "Record Shop",
            color: "#FFF185",
            rotation: -2.6,
            note: "Dug through a dusty $4 crate for an hour to find a clean 1969 pressing of Sinatra's 'My Way'. Worth the dusty fingers."
          },
          {
            id: "n8",
            date: "OCT 24 • MIDNIGHT",
            tag: "Late Laughs",
            color: "#FFD9E8",
            rotation: 2.1,
            note: "Power went out during dinner so we finished cooking pasta by flashlight and talked at the table until 2 AM."
          },
          {
            id: "n9",
            date: "NOV 15 • SUNDAY",
            tag: "Slow Morning",
            color: "#CCF5DC",
            rotation: -1.4,
            note: "Coffee, records spinning in the living room, rain against the window, and zero plans on the calendar all day."
          },
          {
            id: "n10",
            date: "DEC 12 • ROOFTOP",
            tag: "Toast",
            color: "#D8ECFF",
            rotation: 1.9,
            note: "Raised a glass to making it through a wild year with the exact same people who were in my corner on January 1st."
          }
        ]
      }
    },

    // ==========================================
    // 08. YEAR IN PICTURES
    // ==========================================
    {
      id: "pictures",
      number: "08",
      category: "Side B • Track 08",
      title: "Year in Pictures",
      subtitle: "Six frames from the camera roll that hold a whole week of memories inside them.",
      type: "pictures",
      theme: {
        bg: "#171210",
        bgGradient: "radial-gradient(circle at 22% 18%, #362017 0%, #171210 56%, #0D0A09 100%)",
        text: "#FFF9F2",
        muted: "#C7B4A4",
        accent: "#F2744B",
        accentSecondary: "#F5B062",
        cardBg: "rgba(255, 255, 255, 0.07)",
        borderColor: "rgba(245, 176, 98, 0.22)",
        vinylColor: "#F2744B"
      },
      track: {
        title: "Photograph",
        artist: "Ed Sheeran",
        album: "x (Multiply)",
        searchQuery: "Photograph Ed Sheeran",
        youtubeId: "HpphFd_mzXE",
        youtubeIds: ["HpphFd_mzXE", "KKQl-pIRQMY", "BZH_s2N0MKE", "nSDgHBxUbVQ"],
        startSec: 70,
        localSrc: "",
        story: "Because a single photograph can bring back the temperature of the air, the song on the radio, and who was standing next to you.",
        lyricQuote: "“We keep this love in a photograph, we made these memories for ourselves…”",
        bpm: 108,
        color: "#F2744B"
      },
      floatingProps: [
        { kind: "stamp", label: "35MM PRINTS", x: 8, y: 18, rot: -9 },
        { kind: "ticket", label: "ROLL NO. 26", x: 87, y: 19, rot: 11 }
      ],
      content: {
        filmRollName: "Contact Sheet • 2026",
        photos: [
          {
            id: "pic1",
            frame: "01",
            title: "Last Light on the Coast",
            date: "FEB 18",
            location: "Highway 1 Pullout",
            rotation: -1.6,
            imageUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80",
            caption: "Pulled over on the shoulder just as the sun dropped beneath the fog line."
          },
          {
            id: "pic2",
            frame: "02",
            title: "The Desk at 1:20 AM",
            date: "APR 11",
            location: "Worktable",
            rotation: 1.3,
            imageUrl: "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=900&q=80",
            caption: "Warm lamp, cold mug of tea, and the relief of watching the final build turn green."
          },
          {
            id: "pic3",
            frame: "03",
            title: "Above the Tree Line",
            date: "JUN 29",
            location: "Ridge Trail",
            rotation: -1.1,
            imageUrl: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80",
            caption: "Started walking in the dark at 4:30 AM to watch first light spill across the valley."
          },
          {
            id: "pic4",
            frame: "04",
            title: "Encore From the Lawn",
            date: "AUG 14",
            location: "Outdoor Stage",
            rotation: 1.8,
            imageUrl: "https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&w=900&q=80",
            caption: "Everyone around us singing the bridge at the top of their lungs under the stage lights."
          },
          {
            id: "pic5",
            frame: "05",
            title: "Rainy Corner Table",
            date: "OCT 08",
            location: "Neighborhood Café",
            rotation: -1.4,
            imageUrl: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=80",
            caption: "Two hours of quiet sketching while a storm rolled down the street outside."
          },
          {
            id: "pic6",
            frame: "06",
            title: "December Table",
            date: "DEC 19",
            location: "Upstairs Terrace",
            rotation: 1.2,
            imageUrl: "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=900&q=80",
            caption: "Warm plates, string lights, and the friends who made a chaotic year feel like home."
          }
        ]
      }
    },

    // ==========================================
    // 09. YEAR IN SUMMARY
    // ==========================================
    {
      id: "summary",
      number: "09",
      category: "Side B • Track 09",
      title: "Year in Summary",
      subtitle: "The final groove on the record — and an open B-Side to press your own.",
      type: "summary",
      theme: {
        bg: "#12101B",
        bgGradient: "radial-gradient(circle at 20% 20%, #271A40 0%, #12101B 54%, #1A1324 100%)",
        text: "#FFFDF9",
        muted: "#BDB4CF",
        accent: "#F5B014",
        accentSecondary: "#E84E1B",
        cardBg: "rgba(255, 255, 255, 0.06)",
        borderColor: "rgba(245, 176, 20, 0.24)",
        vinylColor: "#F5B014"
      },
      track: {
        title: "Stupid Deep",
        artist: "Jon Bellion",
        album: "Glory Sound Prep",
        searchQuery: "Stupid Deep Jon Bellion",
        youtubeId: "LSYzT6JQZAU",
        youtubeIds: ["LSYzT6JQZAU", "EtlZV2EaZBQ", "a-EvScEZN7A", "THqhi9YYdJ0"],
        startSec: 47,
        localSrc: "",
        story: "Because at the end of a long year of chasing goals and building things, the biggest realization is that everything that truly mattered was already right here.",
        lyricQuote: "“What if who I hoped to be was always me? And the love I fought to feel was always free?”",
        bpm: 84,
        color: "#F5B014"
      },
      floatingProps: [
        { kind: "stamp", label: "END OF SIDE B", x: 2.5, y: 13, rot: -8 },
        { kind: "doodle-star", label: "ONWARD ’27", x: 88, y: 14, rot: 10 }
      ],
      content: {
        headline: "That’s a Wrap on 2026.",
        closingNote: "If this year taught me anything, it’s that a good life isn't measured by how spotless the plan looked in January — it’s measured by the honesty of the work, the people at the table, and the songs playing along the way.",
        nextYearWord: "Intentional",
        signatureLine: "Pressed & archived December 2026"
      }
    }
  ]
};
