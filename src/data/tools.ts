// One source for every tool: cards, hub, table, tool pages, sitemap and llms.txt.
export type Cat = 'record' | 'look' | 'edit' | 'grow' | 'live';

export interface Tool {
  slug: string;
  name: string;
  cat: Cat;
  desc: string;
  runs: 'browser' | 'ai';
  status: 'live' | 'soon';
  fresh?: boolean;   // few others offer it
  pop?: number;      // order among "Popular" on the home page
  who?: string;      // Pexels photo id used in the preview
  faq: { q: string; a: string }[];
}

export const CATS: Record<Cat, { name: string; blurb: string }> = {
  record: { name: 'Record', blurb: 'Capture your screen, your camera, or both.' },
  look: { name: 'Look better', blurb: 'Light, framing, backgrounds and headshots.' },
  edit: { name: 'Edit & export', blurb: 'Captions, clean audio, cuts and conversions.' },
  grow: { name: 'Grow', blurb: 'Turn recordings into Shorts, thumbnails and more.' },
  live: { name: 'Live & stream', blurb: 'Overlays and on-camera extras for calls and streams.' },
};

type Draft = Omit<Tool, 'status' | 'faq'> & Partial<Pick<Tool, 'status' | 'faq'>>;

const defaultFaq = (d: Draft): Tool['faq'] => [
  { q: `Is ${d.name} free?`, a: 'Yes. Every tool is free to use right now, at full quality with no watermark. A Pro plan comes later.' },
  d.runs === 'ai'
    ? { q: 'Is my file stored?', a: 'Your file is processed for this one task and then deleted.' }
    : { q: 'Is my file uploaded?', a: 'No. It runs inside your browser, and your files never leave your device.' },
  { q: 'Do I need Eazycam?', a: 'No, any camera works. Eazycam lets you use your phone’s far better camera instead.' },
];

const t = (d: Draft): Tool => ({ status: 'soon', ...d, faq: d.faq ?? defaultFaq(d) });

export const TOOLS: Tool[] = [
  t({ status: 'live', slug: 'screen-recorder', name: 'Screen + Webcam Recorder', cat: 'record', desc: 'Record your screen with your camera in a corner bubble. Saved to your device, no upload.', runs: 'browser', pop: 1, who: '6937857' }),
  t({ status: 'live', slug: 'teleprompter', name: 'Teleprompter', cat: 'record', desc: 'Your script scrolls as you speak and sits right under the camera, so you never look away.', runs: 'browser', pop: 5 }),
  t({ slug: 'video-message', name: 'Video Message Recorder', cat: 'record', desc: 'Record a quick video and share it with a link. Great for updates, intros and video CVs.', runs: 'ai', who: '4458423' }),
  t({ status: 'live', slug: 'multi-angle', name: 'Multi-angle Recorder', cat: 'record', desc: 'Record your laptop camera and up to two phones at once, perfectly in sync.', runs: 'browser', fresh: true, who: '6325968' }),
  t({ status: 'live', slug: 'overhead-cam', name: 'Overhead Hands Cam', cat: 'record', desc: 'Point your phone down at the desk for teaching, cooking, crafts or handwriting.', runs: 'browser', fresh: true }),
  t({ slug: 'slides-presenter', name: 'Slides + You Presenter', cat: 'record', desc: 'Appear over your slides, cut out from your background, and record or present live.', runs: 'browser', pop: 7, who: '6325968' }),
  t({ slug: 'podcast-recorder', name: 'Remote Podcast Recorder', cat: 'record', desc: 'Each guest records locally in full quality. No more choppy internet audio.', runs: 'ai', who: '36917956' }),
  t({ status: 'live', slug: 'background-blur', name: 'Background Blur & Replace', cat: 'look', desc: 'Blur your room or swap it for any image, live, with no green screen.', runs: 'browser', pop: 2, who: '7606041' }),
  t({ status: 'live', slug: 'background-maker', name: 'Virtual Background Maker', cat: 'look', desc: 'Make clean or branded backgrounds sized for Zoom, Teams and Google Meet.', runs: 'browser' }),
  t({ slug: 'ai-headshot', name: 'AI Headshot Generator', cat: 'look', desc: 'Take one selfie and get professional headshots in the style you pick.', runs: 'ai', pop: 3, who: '27086823' }),
  t({ slug: 'eye-contact', name: 'Eye Contact Fix', cat: 'look', desc: 'Corrects your gaze so you look into the camera while reading notes.', runs: 'browser', who: '7582781' }),
  t({ slug: 'auto-framing', name: 'Auto-framing', cat: 'look', desc: 'Keeps you centred in the shot as you move, like Center Stage.', runs: 'browser', fresh: true, who: '4126695' }),
  t({ status: 'live', slug: 'ring-light', name: 'Screen Ring Light', cat: 'look', desc: 'Turns a spare screen or tablet into a soft, adjustable light for your face.', runs: 'browser', fresh: true, who: '7594319' }),
  t({ slug: 'interview-coach', name: 'Interview Practice Coach', cat: 'look', desc: 'Practise answers on camera and see your eye contact, filler words and pace.', runs: 'browser', who: '7793729' }),
  t({ status: 'live', slug: 'auto-subtitles', name: 'Auto Subtitles', cat: 'edit', desc: 'Accurate captions in English, Hindi and Hinglish, timed to every word.', runs: 'browser', pop: 4, who: '6325954' }),
  t({ slug: 'caption-styles', name: 'Animated Captions', cat: 'edit', desc: 'Bold, word-by-word captions made for Reels, Shorts and TikTok.', runs: 'browser', who: '17744150' }),
  t({ slug: 'silence-remover', name: 'Silence & Filler Remover', cat: 'edit', desc: 'Cuts long pauses and “um”s automatically, so your video moves.', runs: 'browser', who: '9897984' }),
  t({ status: 'live', slug: 'voice-enhancer', name: 'Voice Enhancer', cat: 'edit', desc: 'Removes fan, AC and traffic noise, and makes any mic sound clearer and louder.', runs: 'browser', pop: 6 }),
  t({ status: 'live', slug: 'video-compressor', name: 'Video Compressor', cat: 'edit', desc: 'Shrink videos for WhatsApp, Discord or email without losing quality.', runs: 'browser', who: '6964860' }),
  t({ slug: 'video-converter', name: 'Trim, Convert & GIF', cat: 'edit', desc: 'Trim clips and convert between MP4, MOV, WebM and GIF.', runs: 'browser', who: '34225007' }),
  t({ slug: 'transcript-summary', name: 'Transcript & Summary', cat: 'edit', desc: 'Turn a meeting or lecture recording into a transcript and clear notes.', runs: 'ai' }),
  t({ status: 'live', slug: 'photo-bg-remover', name: 'Photo Background Remover', cat: 'edit', desc: 'Cut out people and objects into a clean transparent PNG.', runs: 'browser', who: '7606041' }),
  t({ slug: 'video-bg-remover', name: 'Video Background Remover', cat: 'edit', desc: 'Remove the background from any video, no green screen needed.', runs: 'browser', who: '7676409' }),
  t({ slug: 'shorts-clipper', name: 'Long Video to Shorts', cat: 'grow', desc: 'Finds the best moments in a long video and turns them into captioned Shorts.', runs: 'ai', pop: 8, who: '36917956' }),
  t({ slug: 'auto-reframe', name: 'Auto Reframe to 9:16', cat: 'grow', desc: 'Makes any video vertical and keeps faces in frame, not just the middle.', runs: 'browser', who: '9897984' }),
  t({ slug: 'thumbnail-maker', name: 'Thumbnail Maker', cat: 'grow', desc: 'Cut yourself out of a frame and drop into bold YouTube thumbnail templates.', runs: 'browser', who: '4126695' }),
  t({ slug: 'reaction-maker', name: 'Reaction & Side-by-side', cat: 'grow', desc: 'Put yourself next to any clip in duet, corner or split layouts.', runs: 'browser', who: '3760809' }),
  t({ status: 'live', slug: 'obs-overlays', name: 'OBS Stream Overlays', cat: 'live', desc: 'Lower-thirds, “starting soon” screens and camera frames, ready for OBS.', runs: 'browser', who: '3930070' }),
  t({ slug: 'name-tag', name: 'Live Name Tag for Calls', cat: 'live', desc: 'Show your name, role and logo on your camera in Zoom, Meet and Teams.', runs: 'browser', fresh: true, who: '12912109' }),
  t({ slug: 'live-captions', name: 'Live Captions on Camera', cat: 'live', desc: 'Captions burned into your video feed as you speak, including Hinglish.', runs: 'browser', fresh: true, who: '6937693' }),
  t({ status: 'live', slug: 'scene-switcher', name: 'Countdown & Scene Switcher', cat: 'live', desc: 'Starting-soon countdowns, BRB and ending scenes, from one browser tab.', runs: 'browser' }),
  t({ status: 'live', slug: 'document-camera', name: 'Phone Document Camera', cat: 'live', desc: 'Show papers and books on a call, straightened and sharp, from your phone.', runs: 'browser', fresh: true, who: '6325952' }),
];

export const toolBySlug = (slug: string) => TOOLS.find(x => x.slug === slug);
export const related = (tool: Tool, n = 3) => TOOLS.filter(x => x.cat === tool.cat && x.slug !== tool.slug).slice(0, n);
export const popular = () => TOOLS.filter(x => x.pop).sort((a, b) => a.pop! - b.pop!);
