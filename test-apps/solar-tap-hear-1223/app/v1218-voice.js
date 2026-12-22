/* Just-in-case narration (2026-12-18 clips, wired 2026-12-22).
   One persistent Audio element, blessed on the first tap, so a line that
   starts after that tap still plays on iPadOS Safari. A missing line is
   silence. This does not call speechSynthesis and does not fetch the
   private manifest. */
(function () {
  "use strict";

  var BASE = "assets-runtime/narration/";
  /* dir, id, exact spoken text. Only lines whose words match what a child sees. */
  var LINES = [];

  function add(dir, id, text) { LINES.push([dir, id, text]); }

  add("v1218", "worlds-that-go-round-another-world-7cfd5d", "Worlds that go round another world");
  add("v1218", "more-moons-to-know-by-sight-55c3fe", "More moons to know by sight");
  add("v1218", "moon-hall-of-fame-fdf380", "Moon Hall of Fame");
  add("v1218", "every-one-of-these-is-the-best-in-the-so-042b5b", "Every one of these is the best in the solar system at something");
  add("v1218", "tap-any-of-them-to-find-out-more-or-to-j-bd911b", "Tap any of them to find out more, or to jump to the rest of its family.");
  add("v1218", "whose-moon-ed40da", "Whose Moon?");
  add("v1218", "a-game-can-you-say-what-it-goes-round-d3729c", "A game — can you say what it goes round?");
  add("v1218", "say-which-world-it-goes-around-3f707d", "Say which world it goes around");
  add("v1218", "rocky-worlds-that-go-round-the-sun-82f9be", "Rocky worlds that go round the Sun");
  add("v1218", "more-asteroids-to-know-by-sight-ceb5cb", "More asteroids to know by sight");
  add("v1218", "three-moons-and-one-of-them-is-ours-2fe034", "Three moons, and one of them is ours");
  add("v1218", "start-with-the-moon-you-already-know-the-58ca6d", "Start with the moon you already know, then meet the two little ones going round Mars.");
  add("v1218", "the-big-four-and-some-small-ones-314006", "The big four, and some small ones");
  add("v1218", "jupiter-has-four-large-moons-that-galile-2dab11", "Jupiter has four large moons that Galileo saw through a telescope four hundred years ago, and they are all completely different from each other.");
  add("v1218", "saturn-s-big-moons-462691", "Saturn's big moons");
  add("v1218", "lakes-jets-and-one-enormous-crater-0fd210", "Lakes, jets and one enormous crater");
  add("v1218", "saturn-s-big-moons-are-some-of-the-stran-673281", "Saturn's big moons are some of the strangest worlds anywhere: one has weather, one sprays water into space, and one looks like it has been hit by a cannonball.");
  add("v1218", "saturn-s-strange-little-moons-dcc54e", "Saturn's strange little moons");
  add("v1218", "ravioli-shepherds-and-a-swap-1b77d9", "Ravioli, shepherds and a swap");
  add("v1218", "these-are-small-and-every-single-one-of-db5b0d", "These are small, and every single one of them is odd. Some are shaped like pasta. Two of them swap places.");
  add("v1218", "the-moons-named-after-plays-and-poems-7b6b28", "The moons named after plays and poems");
  add("v1218", "uranus-is-the-only-planet-whose-moons-ar-17ae12", "Uranus is the only planet whose moons are not named after myths. They are named after characters from Shakespeare's plays and one long poem by Alexander Pope.");
  add("v1218", "one-big-moon-going-the-wrong-way-4a2dd7", "One big moon going the wrong way");
  add("v1218", "neptune-has-one-large-moon-and-a-handful-1724e9", "Neptune has one large moon and a handful of small ones. The large one does something no other big moon does.");
  add("v1218", "pluto-and-the-dwarf-worlds-92643e", "Pluto and the dwarf worlds");
  add("v1218", "even-little-worlds-have-moons-63a7fb", "Even little worlds have moons");
  add("v1218", "you-do-not-have-to-be-a-planet-to-have-a-a1fe39", "You do not have to be a planet to have a moon. Pluto has five, and three other dwarf worlds have their own.");
  add("v1218", "lumpy-worlds-in-the-belt-between-mars-an-b0f117", "Lumpy worlds in the belt between Mars and Jupiter");
  add("v1218", "asteroids-go-round-the-sun-the-same-way-3b41f4", "Asteroids go round the Sun, the same way the planets do. They are much smaller, most of them are lumpy rather than round, and every one of these travels in the wide belt between Mars and Jupiter.");
  add("v1218", "our-own-moon-the-only-one-we-have-walked-2c1002", "Our own moon — the only one we have walked on.");
  add("v1218", "twelve-people-have-stood-on-it-it-always-b92847", "Twelve people have stood on it. It always keeps the same side facing us, so from Earth you never see its back.");
  add("v1218", "the-bigger-closer-moon-of-mars-it-races-a689a4", "The bigger, closer moon of Mars. It races round three times a day.");
  add("v1218", "phobos-is-so-close-to-mars-that-it-goes-decfe7", "Phobos is so close to Mars that it goes round faster than Mars turns. From the ground it would rise in the west and set in the east.");
  add("v1218", "the-smaller-further-moon-of-mars-barely-77686c", "The smaller, further moon of Mars. Barely bigger than a town.");
  add("v1218", "biggest-moon-of-all-5b9eea", "Biggest moon of all");
  add("v1218", "the-reddest-thing-in-the-solar-system-270382", "The reddest thing in the solar system.");
  add("v1218", "tiny-and-inside-jupiter-s-faint-ring-aa2bba", "Tiny, and inside Jupiter's faint ring.");
  add("v1218", "titan-is-the-only-moon-with-a-proper-atm-08d799", "Titan is the only moon with a proper atmosphere. It rains there — but the rain is not water, it is methane, because Titan is far too cold for water to be liquid.");
  add("v1218", "thick-air-and-rain-88ca4b", "Thick air, and rain");
  add("v1218", "the-spray-comes-from-an-ocean-under-the-bffc46", "The spray comes from an ocean under the ice, and some of it becomes part of one of Saturn's rings. A spacecraft flew through the jets and tasted them.");
  add("v1218", "sprays-icy-jets-4f4807", "Sprays icy jets");
  add("v1218", "one-crater-takes-up-nearly-a-third-of-it-1824c0", "One crater takes up nearly a third of it.");
  add("v1218", "the-crater-is-called-herschel-and-whatev-527326", "The crater is called Herschel, and whatever hit Mimas very nearly broke it apart. You can still see cracks on the far side.");
  add("v1218", "one-giant-crater-25311b", "One giant crater");
  add("v1218", "one-side-is-dark-as-tar-the-other-is-bri-e6b4ae", "One side is dark as tar, the other is bright as snow.");
  add("v1218", "iapetus-always-leads-with-the-same-side-743c81", "Iapetus always leads with the same side as it goes round, and that side sweeps up dark dust. It also has a ridge of mountains running right round its middle, like a walnut.");
  add("v1218", "two-different-sides-22a087", "Two different sides");
  add("v1218", "hyperion-tumbles-so-unpredictably-that-n-ca316a", "Hyperion tumbles so unpredictably that nobody can say which way it will be facing next month.");
  add("v1218", "saturn-s-second-biggest-moon-icy-and-hea-ffe7bf", "Saturn's second-biggest moon. Icy and heavily cratered.");
  add("v1218", "has-bright-streaks-that-turned-out-to-be-bff305", "Has bright streaks that turned out to be cliffs of ice.");
  add("v1218", "carries-a-huge-crater-and-a-canyon-most-ae1467", "Carries a huge crater and a canyon most of the way round it.");
  add("v1218", "shaped-like-a-ravioli-with-a-ridge-of-ri-934d54", "Shaped like a ravioli, with a ridge of ring stuff round its middle.");
  add("v1218", "pan-flies-along-a-gap-in-saturn-s-rings-d49199", "Pan flies along a gap in Saturn's rings and sweeps material onto its own equator, which is how it grew the ridge that gives it that shape.");
  add("v1218", "the-ravioli-moon-360847", "The ravioli moon");
  add("v1218", "even-flatter-than-pan-a-little-flying-sa-94c9ad", "Even flatter than Pan — a little flying saucer.");
  add("v1218", "flies-down-a-gap-in-the-rings-and-makes-b00a14", "Flies down a gap in the rings and makes waves in the edges.");
  add("v1218", "daphnis-is-only-about-eight-kilometres-a-add24a", "Daphnis is only about eight kilometres across, and yet its gravity is enough to pull the edge of the ring into waves you can see from a spacecraft.");
  add("v1218", "makes-waves-in-the-rings-eaa69b", "Makes waves in the rings");
  add("v1218", "the-other-sheepdog-it-works-the-far-side-b6601c", "The other sheepdog. It works the far side of the same ring.");
  add("v1218", "janus-and-epimetheus-travel-almost-the-s-a19a01", "Janus and Epimetheus travel almost the same path. Every four years the inner one catches the outer one up, they tug on each other, and they trade places without ever touching.");
  add("v1218", "the-moons-that-swap-places-651126", "The moons that swap places");
  add("v1218", "dark-far-out-and-going-round-saturn-back-5b2b37", "Dark, far out, and going round Saturn backwards.");
  add("v1218", "verona-rupes-on-miranda-is-around-twenty-867946", "Verona Rupes on Miranda is around twenty kilometres tall. Miranda looks as though several different worlds were stuck together.");
  add("v1218", "the-patchwork-moon-e162ab", "The patchwork moon");
  add("v1218", "the-brightest-of-uranus-s-moons-cut-acro-16d6e9", "The brightest of Uranus's moons, cut across by valleys.");
  add("v1218", "the-darkest-of-the-five-with-one-bright-717e4c", "The darkest of the five, with one bright ring on it nobody can explain.");
  add("v1218", "the-outermost-big-one-and-covered-in-old-ebbece", "The outermost big one, and covered in old craters.");
  add("v1218", "a-small-dark-moon-inside-the-big-five-f3817f", "A small dark moon inside the big five.");
  add("v1218", "the-closest-moon-to-uranus-458af2", "The closest moon to Uranus.");
  add("v1218", "herds-one-of-uranus-s-narrow-rings-with-45a360", "Herds one of Uranus's narrow rings with Cordelia.");
  add("v1218", "one-of-a-crowd-of-small-moons-close-in-9d26f3", "One of a crowd of small moons close in.");
  add("v1218", "a-small-inner-moon-on-a-crowded-path-8c7ee6", "A small inner moon on a crowded path.");
  add("v1218", "long-rather-than-round-0f42b3", "Long rather than round.");
  add("v1218", "one-of-the-larger-of-the-small-inner-moo-35f3aa", "One of the larger of the small inner moons.");
  add("v1218", "named-after-a-heroine-who-runs-away-to-t-49585b", "Named after a heroine who runs away to the forest.");
  add("v1218", "named-from-a-poem-rather-than-a-play-442dec", "Named from a poem rather than a play.");
  add("v1218", "tiny-and-it-makes-a-faint-dusty-ring-of-942fac", "Tiny, and it makes a faint dusty ring of its own.");
  add("v1218", "far-out-dark-and-going-round-backwards-607a45", "Far out, dark, and going round backwards.");
  add("v1218", "the-biggest-of-the-far-out-captured-ones-3bc58f", "The biggest of the far-out captured ones, and the reddest.");
  add("v1218", "a-small-dark-moon-a-very-long-way-out-6d6ac9", "A small dark moon a very long way out.");
  add("v1218", "another-distant-one-also-going-the-wrong-8146b5", "Another distant one, also going the wrong way.");
  add("v1218", "the-only-big-moon-that-goes-round-its-pl-8cabc2", "The only big moon that goes round its planet backwards.");
  add("v1218", "every-other-big-moon-travels-the-same-wa-810a2e", "Every other big moon travels the same way its planet spins. Triton does not, which is the strongest clue that it did not form there — Neptune caught it.");
  add("v1218", "goes-round-backwards-c11ffe", "Goes round backwards");
  add("v1218", "almost-big-enough-for-gravity-to-have-pu-be61cb", "Almost big enough for gravity to have pulled it round. Almost.");
  add("v1218", "swings-far-out-and-back-again-on-a-very-3b88d4", "Swings far out and back again on a very stretched path.");
  add("v1218", "voyager-2-is-the-only-spacecraft-that-ha-f8bc00", "Voyager 2 is the only spacecraft that has ever seen it.");
  add("v1218", "keeps-the-clumps-in-one-of-neptune-s-rin-9feb2f", "Keeps the clumps in one of Neptune's rings in place.");
  add("v1218", "one-of-the-small-inner-moons-close-to-th-71942b", "One of the small inner moons, close to the rings.");
  add("v1218", "a-small-flat-moon-whose-name-means-sea-28df32", "A small flat moon whose name means 'sea'.");
  add("v1218", "very-small-and-nobody-knew-it-was-there-1218c0", "Very small, and nobody knew it was there until 2013.");
  add("v1218", "so-big-next-to-pluto-that-the-two-of-the-713b07", "So big next to Pluto that the two of them swing round each other.");
  add("v1218", "charon-is-about-half-as-wide-as-pluto-th-80cca7", "Charon is about half as wide as Pluto. They always keep the same faces towards each other, turning together like two dancers holding hands.");
  add("v1218", "pluto-s-dancing-partner-701887", "Pluto's dancing partner");
  add("v1218", "small-bright-and-tumbling-f28c2e", "Small, bright and tumbling.");
  add("v1218", "the-outermost-of-pluto-s-little-moons-cfd0ef", "The outermost of Pluto's little moons.");
  add("v1218", "tiny-dark-and-shaped-like-two-lumps-stuc-f44153", "Tiny, dark, and shaped like two lumps stuck together.");
  add("v1218", "the-bigger-moon-of-haumea-and-made-of-ve-0232a8", "The bigger moon of Haumea, and made of very clean ice.");
  add("v1218", "haumea-s-smaller-inner-moon-4d966a", "Haumea's smaller, inner moon.");
  add("v1218", "the-moon-of-eris-the-dwarf-world-that-st-3b95fb", "The moon of Eris, the dwarf world that started the argument about Pluto.");
  add("v1218", "found-in-2016-very-dark-and-still-waitin-23d1ab", "Found in 2016, very dark, and still waiting for a proper name.");
  add("v1218", "one-of-the-biggest-asteroids-in-the-belt-072bbb", "One of the biggest asteroids in the belt, and the only one you can spot without a telescope.");
  add("v1218", "vesta-has-a-mountain-at-its-south-pole-m-17b539", "Vesta has a mountain at its south pole more than twice the height of Mount Everest, sitting in the middle of an enormous crater.");
  add("v1218", "psyche-may-be-the-leftover-metal-core-of-5e36ec", "Psyche may be the leftover metal core of a small world that was smashed apart long ago. A spacecraft is on its way there now.");
  add("v1218", "dactyl-is-only-about-one-and-a-half-kilo-bb54bd", "Dactyl is only about one and a half kilometres across. Galileo photographed the pair in 1993, and it was the first moon anybody had ever found going round an asteroid.");
  add("v1218", "galileo-flew-past-gaspra-in-1991-on-its-bb7ccb", "Galileo flew past Gaspra in 1991 on its way to Jupiter. Before that, nobody had ever seen an asteroid close up.");
  add("v1218", "mathilde-turns-so-slowly-that-one-of-its-1a8849", "Mathilde turns so slowly that one of its days lasts more than seventeen Earth days.");

  add("v1218-facts", "thebe-factshort-d44509", "Its dust makes one of Jupiter's faint rings.");
  add("v1218-facts", "metis-factshort-5e8007", "The closest moon to Jupiter of them all.");
  add("v1218-facts", "himalia-factshort-b83bf9", "The biggest of Jupiter's far-out, dark little moons.");
  add("v1218-facts", "prometheus-factshort-2dccbf", "One of two sheepdog moons that keep a thin ring in line.");
  add("v1218-facts", "janus-factshort-51a714", "Swaps orbits with Epimetheus every four years.");
  add("v1218-facts", "epimetheus-factshort-a95099", "The other half of the swap. Same path, four years apart.");

  add("v1218", "the-giant-planets-b27e98", "The giant planets");
  add("v1218", "the-question-in-the-night-sky-6786ed", "The Question in the Night Sky");
  add("v1218", "ari-opens-a-book-and-dot-wakes-up-7d6515", "Ari opens a book, and Dot wakes up");
  add("v1218", "everything-travels-around-the-sun-e69601", "Everything travels around the Sun");
  add("v1218", "the-star-at-the-centre-8d63f9", "The star at the centre");
  add("v1218", "the-smallest-planet-closest-to-the-sun-48ea84", "The smallest planet, closest to the Sun");
  add("v1218", "mars-keeps-two-little-moons-db7dc2", "Mars keeps two little moons");
  add("v1218", "rocky-worlds-with-room-between-them-20cc80", "Rocky worlds with room between them");
  add("v1218", "four-great-worlds-986388", "Four great worlds");
  add("v1218", "the-planet-with-bright-rings-9e7253", "The planet with bright rings");
  add("v1218", "two-of-saturn-s-moons-89d475", "Two of Saturn's moons");
  add("v1218", "the-planet-that-rolls-7e0dfd", "The planet that rolls");
  add("v1218", "moons-named-out-of-stories-dd37bd", "Moons named out of stories");
  add("v1218", "neptune-s-backwards-moon-d9dbcf", "Neptune's backwards moon");
  add("v1218", "a-dwarf-planet-and-its-big-moon-5799eb", "A dwarf planet and its big moon");
  add("v1218", "our-journey-continues-8e5fe4", "Our Journey Continues");
  add("v1218", "where-to-go-next-0320ac", "Where to go next");
  add("v1218", "what-is-a-moon-4802cb", "What is a moon?");
  add("v1218", "explore-moons-5ef664", "Explore moons");
  add("v1218", "a-moon-travels-around-a-planet-the-way-a-41ddf6", "A moon travels around a planet, the way a planet travels around the Sun. Some moons are huge. Some are tiny. Tap one to look closer.");
  add("v1218", "round-worlds-of-their-own-96872d", "Round worlds of their own");
  add("v1218", "thickest-air-94c0af", "Thickest air");
  add("v1218", "lumpy-and-small-fb5b1b", "Lumpy and small");
  add("v1218", "bigger-one-17c3c3", "Bigger one");
  add("v1218", "smaller-one-984483", "Smaller one");
  add("v1218", "three-very-different-moons-5b078d", "Three very different moons");
  add("v1218", "the-largest-moon-of-all-a8dac9", "The largest moon of all");
  add("v1218", "the-one-you-can-see-tonight-afeea7", "The one you can see tonight");
  add("v1218", "a-lumpy-rock-the-size-of-a-city-010138", "A lumpy rock the size of a city");
  add("v1218", "a-few-to-say-out-loud-104870", "A few to say out loud");
  add("v1218", "explore-the-belt-e2dfc1", "Explore the belt");
  add("v1218", "explore-the-asteroid-belt-adbf46", "Explore the Asteroid Belt");
  add("v1218", "choose-one-of-ten-worlds-c101d5", "Choose one of ten worlds");
  add("v1218", "ida-dactyl-937156", "Ida & Dactyl");
  add("v1218", "how-wide-95c6f7", "How wide");
  add("v1218", "525-km-47bc51", "525 km");
  add("v1218", "513-km-2ce983", "513 km");
  add("v1218", "closest-view-9166d6", "Closest view");
  add("v1218", "434-km-25510c", "434 km");
  add("v1218", "247-km-89ae43", "247 km");
  add("v1218", "222-km-cda1ca", "222 km");
  add("v1218", "known-from-185d59", "Known from");
  add("v1218", "next-visitor-fc2cc2", "Next visitor");
  add("v1218", "100-km-bdb170", "100 km");
  add("v1218", "eye-duh-and-dak-til-10e942", "EYE-duh and DAK-til");
  add("v1218", "31-km-wide-941817", "31 km wide");
  add("v1218", "explore-the-moons-6795fe", "Explore the moons");
  add("v1218", "explore-jupiter-s-moons-29d168", "Explore Jupiter's moons");
  add("v1218", "nine-moons-drawn-in-two-scales-66d89e", "Nine moons, drawn in two scales");
  add("v1218", "3-643-km-567055", "3,643 km");
  add("v1218", "3-122-km-4cae99", "3,122 km");
  add("v1218", "5-262-km-3fea40", "5,262 km");
  add("v1218", "4-821-km-f1a0b2", "4,821 km");
  add("v1218", "craters-everywhere-4c7c4b", "Craters everywhere");
  add("v1218", "167-km-1f6928", "167 km");
  add("v1218", "170-km-02a05f", "170 km");
  add("v1218", "saturn-s-many-moons-b67818", "Saturn's many moons");
  add("v1218", "a-family-of-very-different-worlds-2be0ba", "A family of very different worlds");
  add("v1218", "saturn-has-many-moons-and-they-are-very-e94064", "Saturn has many moons, and they are very different from one another. Some are large round worlds. Others are tiny moons that shape the rings. Tap a path to begin.");
  add("v1218", "strange-little-moons-b1d41b", "Strange little moons");
  add("v1218", "eight-small-moons-each-one-odd-37b926", "Eight small moons, each one odd");
  add("v1218", "these-moons-are-small-and-every-single-o-dd821d", "These moons are small, and every single one of them is odd. Some are shaped like pasta. Two of them swap places. Choose a group to look closer.");
  add("v1218", "ring-shapers-d8f4c7", "Ring shapers");
  add("v1218", "two-sheepdogs-226dac", "Two sheepdogs");
  add("v1218", "far-out-phoebe-1aea38", "Far-out Phoebe");
  add("v1218", "four-very-different-saturn-moons-7e5220", "Four very different Saturn moons");
  add("v1218", "icy-jets-from-an-ocean-eb97f3", "Icy jets from an ocean");
  add("v1218", "one-dark-side-and-one-bright-side-9e8358", "One dark side and one bright side");
  add("v1218", "tumbling-like-a-sponge-03e31d", "Tumbling like a sponge");
  add("v1218", "saturn-s-other-big-moons-e5f34d", "Saturn's other big moons");
  add("v1218", "three-icy-worlds-5fc776", "Three icy worlds");
  add("v1218", "tee-thiss-a-huge-crater-and-a-canyon-mos-ab9518", "TEE-thiss — a huge crater and a canyon most of the way around it.");
  add("v1218", "the-ravioli-moons-2537d4", "The ravioli moons");
  add("v1218", "three-moons-that-shape-the-rings-32846f", "Three moons that shape the rings");
  add("v1218", "daf-nis-flies-down-a-ring-gap-and-makes-9364a4", "DAF-nis — flies down a ring gap and makes waves in its edges.");
  add("v1218", "the-two-sheepdogs-dd50e0", "The two sheepdogs");
  add("v1218", "herding-saturn-s-thin-f-ring-43c1db", "Herding Saturn's thin F ring");
  add("v1218", "swapping-orbits-e9182a", "Swapping orbits");
  add("v1218", "a-far-out-backward-path-2f8c99", "A far-out backward path");
  add("v1218", "five-moons-five-stories-9d195c", "Five moons, five stories");
  add("v1218", "uranus-has-five-major-moons-their-names-a03614", "Uranus has five major moons. Their names come from literature, and every moon has a different icy surface. Tap one to look closer.");
  add("v1218", "bright-faulted-ice-7bc38e", "Bright, faulted ice");
  add("v1218", "largest-major-moon-baa910", "Largest major moon");
  add("v1218", "old-and-cratered-05832d", "Old and cratered");
  add("v1218", "more-literary-names-5b4878", "More literary names");
  add("v1218", "ten-small-moons-close-to-uranus-bec674", "Ten small moons close to Uranus");
  add("v1218", "herds-a-narrow-ring-with-cordelia-de347e", "Herds a narrow ring with Cordelia.");
  add("v1218", "one-of-the-larger-small-inner-moons-60f4a4", "One of the larger small inner moons.");
  add("v1218", "the-far-ones-that-go-backwards-a3db83", "The far ones that go backwards");
  add("v1218", "four-distant-captured-moons-324096", "Four distant captured moons");
  add("v1218", "kal-ih-ban-far-out-and-dark-184f78", "KAL-ih-ban — far out and dark.");
  add("v1218", "sik-or-ax-the-biggest-and-reddest-of-the-70669e", "SIK-or-ax — the biggest and reddest of the four.");
  add("v1218", "pross-per-oh-a-small-dark-moon-a-very-lo-ec2754", "PROSS-per-oh — a small dark moon a very long way out.");
  add("v1218", "set-eh-bos-another-distant-backward-moon-5e116b", "SET-eh-bos — another distant backward moon.");
  add("v1218", "compare-their-sizes-b37e0f", "Compare their sizes");
  add("v1218", "five-moons-from-small-to-large-e98ce8", "Five moons, from small to large");
  add("v1218", "similar-in-size-to-ariel-8a321a", "Similar in size to Ariel");
  add("v1218", "voyager-views-4c1469", "Voyager views");
  add("v1218", "one-brief-visit-in-1986-21346a", "One brief visit in 1986");
  add("v1218", "twenty-pages-tap-one-to-go-there-04c546", "Twenty pages. Tap one to go there.");
  add("v1218", "back-to-belt-1f45f9", "Back to belt");
  add("v1218", "back-to-moons-e22ab5", "Back to moons");
  add("v1218", "real-size-comparison-9fc559", "Real size comparison");
  add("v1218", "tap-a-moon-d8ca6a", "Tap a moon");
  add("v1218", "actual-size-e18d14", "Actual size");
  add("v1218", "tap-an-asteroid-4a5abc", "Tap an asteroid");
  add("v1218", "watch-a-volcano-go-26c67b", "Watch a volcano go");
  add("v1218", "jupiter-squeezes-io-as-it-goes-round-and-81f444", "Jupiter squeezes Io as it goes round, and the squeezing keeps the inside hot.");
  add("v1218", "look-under-the-ice-e6b3bd", "Look under the ice");
  add("v1218", "the-cracks-are-in-the-ice-the-water-is-u-27d4e4", "The cracks are in the ice. The water is underneath, and there is more of it than in every ocean on Earth.");
  add("v1218", "put-it-beside-mercury-5bc4a9", "Put it beside Mercury");
  add("v1218", "ganymede-is-5-268-km-across-mercury-is-4-5e34fc", "Ganymede is 5,268 km across. Mercury is 4,879. Our Moon is 3,475.");
  add("v1218", "watch-it-rain-c1ebc4", "Watch it rain");
  add("v1218", "titan-is-the-only-other-place-we-know-of-f3db59", "Titan is the only other place we know of with rivers, lakes and rain — but the rain is methane, not water.");
  add("v1218", "turn-on-the-jets-f173b0", "Turn on the jets");
  add("v1218", "the-spray-comes-from-an-ocean-under-the-4d027c", "The spray comes from an ocean under the ice — and some of it becomes one of Saturn's rings.");
  add("v1218", "make-the-waves-6e837f", "Make the waves");
  add("v1218", "eight-kilometres-of-rock-and-its-gravity-3a2668", "Eight kilometres of rock, and its gravity is still enough to pull the ring edge into waves.");
  add("v1218", "watch-them-swap-97b236", "Watch them swap");
  add("v1218", "they-never-touch-the-inner-one-is-faster-9a4530", "They never touch. The inner one is faster, so it catches the outer one up — then they tug on each other and trade orbits. Squashed here: each trade takes four real years, and they trade back again.");
  add("v1218", "see-it-go-backwards-69db13", "See it go backwards");
  add("v1218", "every-other-big-moon-travels-the-way-its-413af2", "Every other big moon travels the way its planet spins. Triton does not — which is how we know Neptune caught it.");
  add("v1218", "watch-them-dance-a01152", "Watch them dance");

  function norm(s) {
    return String(s || "")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201c\u201d]/g, '"')
      .replace(/[\u2013\u2014]/g, "-")
      .replace(/\u2026/g, "...")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/[.!?…,;:]+$/g, "")
      .toLowerCase();
  }

  var CLIPS = {};
  LINES.forEach(function (row) {
    CLIPS[norm(row[2])] = row[0] + "/" + row[1] + ".m4a";
  });

  var audio = null;
  var blessed = false;
  var blessGen = 0;
  var spoke = false;
  var pending = "";

  function soundOff() {
    var b = document.getElementById("mxSound") ||
            document.getElementById("sound") ||
            document.getElementById("btn-sound");
    if (!b) return false;
    if (b.classList && b.classList.contains("muted")) return true;
    var t = (b.textContent || "").replace(/\s+/g, " ").trim();
    if (/sound off/i.test(t) || /^muted$/i.test(t)) return true;
    if (b.getAttribute("aria-pressed") === "false" &&
        (b.id === "btn-sound" || /sound/i.test(t))) return true;
    return false;
  }

  function stop() {
    try {
      if (audio) { audio.pause(); }
    } catch (e) {}
  }

  function ensure() {
    if (!audio) audio = new Audio();
    return audio;
  }

  function bless() {
    if (blessed) return;
    var gen = ++blessGen;
    try {
      var a = ensure();
      a.muted = true;
      var p = a.play();
      var finish = function () {
        if (gen !== blessGen) return;
        try { a.pause(); } catch (e) {}
        a.muted = false;
        blessed = true;
      };
      if (p && p.then) p.then(finish, function () { a.muted = false; });
      else finish();
    } catch (e) {}
  }

  function playSrc(src) {
    if (soundOff() || !src) return false;
    /* Stop the page's own speech first (its read-aloud and name shims), so two
       voices never overlap. The wrapper below only pauses this element too. */
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e0) {}
    blessGen++;
    blessed = true;
    try {
      var a = ensure();
      a.muted = false;
      a.pause();
      a.src = src;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
      spoke = true;
      return true;
    } catch (e) {
      return false;
    }
  }

  function play(text) {
    var rel = CLIPS[norm(text)];
    if (!rel) return false;
    return playSrc(BASE + rel);
  }

  function announce(text) {
    if (spoke) return false;
    return play(text);
  }

  /* A tap on a real control owns this gesture, even when that control has
     no clip. The armed screen title then stays quiet. */
  function claim() { spoke = true; }

  function arm(text) { pending = text || ""; }

  document.addEventListener("pointerdown", function () {
    bless();
    spoke = false;
  }, true);
  document.addEventListener("touchend", function () { bless(); }, true);
  document.addEventListener("click", function () {
    if (spoke) { pending = ""; return; }
    if (!pending) return;
    var line = pending;
    pending = "";
    play(line);
  }, false);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") stop();
  });

  if (window.speechSynthesis && typeof speechSynthesis.cancel === "function" &&
      !speechSynthesis.cancel.__v1218) {
    var cancel = speechSynthesis.cancel.bind(speechSynthesis);
    var wrapped = function () { stop(); return cancel(); };
    wrapped.__v1218 = true;
    speechSynthesis.cancel = wrapped;
  }

  window.V1218 = {
    play: play,
    playSrc: playSrc,
    stop: stop,
    announce: announce,
    claim: claim,
    arm: arm,
    norm: norm
  };
})();
