export const site = {
  name: "Jake Ryu",
  // Who Jake is, shown on the home diagram's person node. Job titles stay in the experience timeline.
  role: "Software Architect",
  slogan: "Design with Depth, Build with Intent",
  // Shown under the name on the home page. Search results and share images keep the slogan.
  welcome: "Hi, I'm Jake, a hands-on software architect. Welcome, and have a look around.",
  origin: "https://jakeryu.com",
  // Cloudflare Web Analytics beacon token. Public by design; the beacon sets no cookies.
  analyticsToken: "832a782c08144b36928bc0a20ffd58eb",
  social: {
    github: "https://github.com/JakeRyu",
    linkedin: "https://www.linkedin.com/in/jakeryu/",
    email: "mailto:jake@ecomcraft.co.uk",
  },
} as const;
