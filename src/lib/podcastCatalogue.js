// The podcasts the Podcasts module knows (2026-10-09). Pure, plain JS: the
// client reads it for names, the server (api/_lib/podcastSource.js and
// api/_lib/podcasts.js) for the feeds it may read.
//
// RFI's learner podcasts for French (owner, 2026-10-09) and ¡Cuéntame! for
// Spanish (owner, 2026-12-08), for now. A Spotify link is
// accepted when its title matches an episode in one of these feeds, so the
// list is also the whole of what a student can add: anything else gets "Only
// RFI's learner podcasts can be added for now, such as Journal en français
// facile." The catalogue lives in code, as the lessons do (src/data/lessons),
// because the server can only match a Spotify title against feeds it already
// knows; the database keeps only the slug (podcast_follows.podcast,
// podcast_episodes.podcast, migration_017).
//
//   slug   the name the database keeps; never change one, or the follows and
//          episodes saved under it stop showing
//   name   as RFI writes it, shown on every page
//   by     the byline under a podcast's name
//   feed   RFI's own RSS feed (francaisfacile.rfi.fr, the only RFI host the
//          server will read)
//   lang   'es' for a Spanish podcast; French when absent
//   transcript  'google-doc' when the transcript is a Google Doc linked in
//          each episode's notes; RFI's episode page when absent
//   timed  false when a passage can't be placed in the recording
//   zone   the time zone its dates are shown in; Europe/Paris when absent
//   dated  true for Journal en français facile, which is a news bulletin a
//          day: its episode page is headed with the long date ("Tuesday 6
//          October") and it has stories with start times. The others are one
//          short topic each and are headed with the episode's title.
//
// The limits every part of the module shares:
//   MAX_PASSAGES  never more questions than this in one episode (owner,
//                 2026-10-09: 10). Episodes longer than 12 minutes are out of
//                 scope for now, and still get at most this many, spread over
//                 the whole episode.

export const PODCASTS = [
  { slug: 'journal-en-francais-facile', name: 'Journal en français facile', by: 'RFI',
    feed: 'https://francaisfacile.rfi.fr/fr/podcasts/journal-en-fran%C3%A7ais-facile/podcast',
    dated: true },
  { slug: 'les-mots-de-l-info', name: 'Les mots de l’info', by: 'RFI',
    feed: 'https://francaisfacile.rfi.fr/fr/podcasts/les-mots-de-l-info/podcast', dated: false },
  { slug: 'un-mot-une-histoire', name: 'Un mot, une histoire', by: 'RFI',
    feed: 'https://francaisfacile.rfi.fr/fr/podcasts/un-mot-une-histoire/podcast', dated: false },
  // Spanish (owner, 2026-12-08: "add the podcast module to the spanish app
  // and link the cuentame podcast"). ¡Cuéntame! is Marta Ruiz Yedinak's
  // podcast for learners of Spanish. Its feed is on anchor.fm, and each
  // episode's notes link the transcript as a Google Doc, which the server
  // reads as plain text (api/_lib/podcastSource.js). The transcript is the
  // story as written, 250 to 550 words for a recording of 7 to 19 minutes, so
  // the recording says a good deal that the transcript doesn't and where a
  // passage is said can't be worked out from the text: `timed: false`, and its
  // passages have no Listen button of their own (the play bar plays the whole
  // recording).
  { slug: 'cuentame', name: '¡Cuéntame!', by: 'Marta Ruiz Yedinak',
    feed: 'https://anchor.fm/s/4baec630/podcast/rss', dated: false,
    lang: 'es', transcript: 'google-doc', timed: false, zone: 'America/Chicago' },
];

export const podcastBySlug = (slug) => PODCASTS.find((p) => p.slug === slug) || null;

// The language a podcast is in: "fr" unless its entry says otherwise. The
// database keeps only the slug, so this is how every part of the module
// tells a French podcast from a Spanish one: which app lists it, which
// prompts write and mark its questions, and which deck its words go to.
export const podcastLang = (slug) => podcastBySlug(slug)?.lang || 'fr';
export const podcastsIn = (lang) => PODCASTS.filter((p) => (p.lang || 'fr') === (lang === 'es' ? 'es' : 'fr'));
// False for a podcast whose passages can't be placed in its recording.
export const podcastTimed = (slug) => podcastBySlug(slug)?.timed !== false;

export const MAX_PASSAGES = 10;

// The longest typed answer the server marks, and the sentence both the page
// and the server give when the Podcasts tables aren't set up. One copy each,
// so the two sides can't drift.
export const MAX_TYPED = 2000;
export const NOT_SET_UP = "Podcasts need a database update first: run migrations/migration_017_podcasts.sql in Supabase.";
