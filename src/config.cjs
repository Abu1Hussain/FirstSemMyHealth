module.exports = {
  name: 'myhealth',
  email: 'info@myhealthbh.online',
  demo: 'https://meftah7.github.io/myhealthcare_v2/',
  site: 'https://myhealthbh.online',
  // The fictional PDF the website AI chat reads (same file and ID as the gateway fixture
  // in Meftah7/myhealthcare_v2 services/report_ai/demo_samples/).
  sampleReport: { id: 'myhealth-sample-lab-report', file: 'myhealth-sample-lab-report.pdf', path: 'assets/samples/myhealth-sample-lab-report.pdf' },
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
