module.exports = {
  name: 'myhealth',
  email: 'info@myhealthbh.online',
  demo: 'https://meftah7.github.io/myhealthcare_v2/',
  site: 'https://myhealthbh.online',
  // FICTIONAL documents issued by MyHealth for the public demo account, one or more per
  // issued type. They are copies of the gateway's trusted registry
  // (Meftah7/myhealthcare_v2 services/report_ai/verified_documents/, copied with
  // `node tools/verified_documents.mjs --check --copy <this repo>/dist/assets/samples/verified`);
  // check.cjs confirms each file still has the fingerprint recorded here.
  demoDocuments: { dir: 'assets/samples/verified', list: require('./demo-documents.json') },
  repository: 'https://github.com/Meftah7/myhealthcare_v2',
  // Put your finished MP4 in dist/assets and change this to assets/walkthrough.mp4.
  // Leave empty to show the honest coming-soon panel and local video preview control.
  walkthroughVideo: '',
  walkthroughCaptions: '',
  // YouTube video shown in “Meet myhealth” when no MP4 is configured above.
  // Embedded through youtube-nocookie.com; playback starts only when the visitor presses Play.
  youtubeVideoId: 'HYgepUdGxLg',
  reviewedCommit: '65c3466a094697081bb30757875438c28bcdf90b',
  reviewedDate: '26 November 2026'
};
