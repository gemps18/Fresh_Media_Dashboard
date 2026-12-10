import type { Account } from "@/types";
import { makeHashtagPosts, makePosts } from "./sampleStats";

const asOf = "2026-12-07";

export const sampleAccounts: Account[] = [
  {
    id: "fresh-media",
    name: "Fresh Media",
    niche: "Marketing agency",
    handles: { tt: "freshmedia", ig: "freshmedia", yt: "freshmedia" },
    postsPerWeekGoal: 5,
    dataAsOf: asOf,
    followers: { tt: 12000, ig: 8400, yt: 900 },
    posts: {
      tt: makePosts("tt", 1, asOf, 40000),
      ig: makePosts("ig", 2, asOf, 15000),
      yt: makePosts("yt", 3, asOf, 6000),
    },
    hashtags: [
      {
        tag: "marketingtips",
        platforms: ["tt", "ig"],
        paused: false,
        posts: makeHashtagPosts(["tt", "ig"], 11, asOf, 60000),
      },
      {
        tag: "socialmediastrategy",
        platforms: ["tt", "ig"],
        paused: false,
        posts: makeHashtagPosts(["tt", "ig"], 12, asOf, 45000),
      },
      {
        tag: "contentcreation",
        platforms: ["tt"],
        paused: false,
        posts: makeHashtagPosts(["tt"], 13, asOf, 80000),
      },
      {
        tag: "smallbusinessmarketing",
        platforms: ["ig"],
        paused: false,
        posts: makeHashtagPosts(["ig"], 14, asOf, 25000),
      },
      {
        tag: "reelstips",
        platforms: ["ig"],
        paused: false,
        posts: makeHashtagPosts(["ig"], 15, asOf, 35000),
      },
    ],
  },
  {
    id: "client-sample",
    name: "Sample Client",
    niche: "Skincare",
    handles: { tt: "sampleclient", ig: "sampleclient" },
    postsPerWeekGoal: 4,
    dataAsOf: asOf,
    followers: { tt: 5200, ig: 3100 },
    posts: {
      tt: makePosts("tt", 4, asOf, 18000),
      ig: makePosts("ig", 5, asOf, 7000),
      yt: [],
    },
    hashtags: [
      {
        tag: "skincareroutine",
        platforms: ["tt", "ig"],
        paused: false,
        posts: makeHashtagPosts(["tt", "ig"], 21, asOf, 90000),
      },
      {
        tag: "glowingskin",
        platforms: ["tt", "ig"],
        paused: false,
        posts: makeHashtagPosts(["tt", "ig"], 22, asOf, 50000),
      },
      {
        tag: "cleanbeauty",
        platforms: ["ig"],
        paused: false,
        posts: makeHashtagPosts(["ig"], 23, asOf, 30000),
      },
      {
        tag: "skincaretips",
        platforms: ["tt"],
        paused: false,
        posts: makeHashtagPosts(["tt"], 24, asOf, 70000),
      },
    ],
  },
];
