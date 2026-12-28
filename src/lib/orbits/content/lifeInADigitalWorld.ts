import { defineOrbit } from "../defineOrbit";
import type { OrbitDefinition } from "../types";

export const LIFE_IN_A_DIGITAL_WORLD_ORBITS: readonly OrbitDefinition[] = [
  defineOrbit({
    orbitKey: "digital_comparing_myself_to_others",
    title: "Comparing Myself to Others",
    regionKey: "life_in_a_digital_world",
    shortDescription: "Someone else's highlight reel is getting in your head.",
    situation: "You keep comparing yourself to people online or at school.",
    openingTitle: "Comparing Myself to Others",
    openingBody:
      "Comparison usually starts with a real feeling and a missing piece of context. Separate what you saw from the story you added.",
    sortOrder: 1,
    questions: [
      {
        planet: "explore",
        prompt: "What comparison has been sticking with you lately?",
        explanation: "Name the specific comparison before deciding what it means.",
      },
      {
        planet: "express",
        prompt: "What do you notice yourself feeling or thinking when it happens?",
        explanation: "Putting the reaction into words makes it easier to look at.",
      },
      {
        planet: "explore",
        prompt: "What did you actually see, and what did you fill in?",
        explanation: "Facts and assumptions are easier to handle when they are separate.",
      },
      {
        planet: "explore",
        prompt: "What might be missing from the picture you compared yourself to?",
        explanation: "Most highlight reels leave out ordinary, messy, or private parts.",
      },
      {
        planet: "stand",
        prompt: "What would you say to yourself the next time that comparison starts?",
        explanation: "A short, honest line is more useful than a pep talk.",
      },
      {
        planet: "explore",
        prompt: "What matters to you that this comparison does not measure?",
        explanation: "Your values are a better yardstick than someone else's post.",
      },
    ],
  }),
  defineOrbit({
    orbitKey: "digital_beyond_the_likes",
    title: "Beyond the Likes",
    regionKey: "life_in_a_digital_world",
    shortDescription: "Likes, views, or replies started to feel like a score.",
    situation: "Online reactions are affecting how you see what you shared.",
    openingTitle: "Beyond the Likes",
    openingBody:
      "A number can feel personal even when it is a weak measure of whether something mattered.",
    sortOrder: 2,
    questions: [
      {
        planet: "explore",
        prompt: "What did you post or share, and what reaction were you hoping for?",
        explanation: "Start with what you wanted, not just what happened.",
      },
      {
        planet: "express",
        prompt: "How did the response, or lack of one, land for you?",
        explanation: "Describe the reaction without turning it into a verdict on you.",
      },
      {
        planet: "explore",
        prompt: "What can a like or view actually tell you, and what can it not tell you?",
        explanation: "A count is information. It is not a full review of your worth.",
      },
      {
        planet: "stand",
        prompt: "If the post mattered to you, how would you say that without waiting for numbers?",
        explanation: "Practice locating value in the thing itself.",
      },
      {
        planet: "connect",
        prompt: "Who could you talk to about this without turning it into a performance?",
        explanation: "A real conversation can give more useful feedback than a feed.",
      },
      {
        planet: "explore",
        prompt: "What would you still want to share even if nobody reacted?",
        explanation: "That answer can show what is yours, not the audience's.",
      },
    ],
  }),
  defineOrbit({
    orbitKey: "digital_everyone_else_looks_happier",
    title: "Everyone Else Looks Happier",
    regionKey: "life_in_a_digital_world",
    shortDescription: "Other people's lives look easier, brighter, or more together.",
    situation: "It looks like everyone else is having a better time.",
    openingTitle: "Everyone Else Looks Happier",
    openingBody:
      "People usually post the part they want seen. That does not make your ordinary day a failure.",
    sortOrder: 3,
    questions: [
      {
        planet: "explore",
        prompt: "Whose life has been looking happier than yours, and where are you seeing it?",
        explanation: "Be specific about the picture, not the whole world.",
      },
      {
        planet: "express",
        prompt: "What does that comparison bring up for you?",
        explanation: "Name the feeling or thought without judging it.",
      },
      {
        planet: "explore",
        prompt: "What are you not seeing about their day, week, or private life?",
        explanation: "Missing context is part of almost every online impression.",
      },
      {
        planet: "explore",
        prompt: "What does a decent day actually look like for you, even if it is not post-worthy?",
        explanation: "Ordinary good is still good.",
      },
      {
        planet: "connect",
        prompt: "How could you tell a friend the honest version of your week?",
        explanation: "Practice a real update, not a highlight reel.",
      },
      {
        planet: "explore",
        prompt: "What would help you spend less time ranking your life against a feed?",
        explanation: "A small practical shift is enough.",
      },
    ],
  }),
  defineOrbit({
    orbitKey: "digital_being_left_out_online",
    title: "Being Left Out Online",
    regionKey: "life_in_a_digital_world",
    shortDescription: "You saw plans, photos, or a chat you were not part of.",
    situation: "You feel left out because of something you saw online.",
    openingTitle: "Being Left Out Online",
    openingBody:
      "Seeing the evidence of being left out can make the story in your head move fast. Slow it down.",
    sortOrder: 4,
    questions: [
      {
        planet: "explore",
        prompt: "What did you see that made you feel left out?",
        explanation: "Start with the post, chat, or story itself.",
      },
      {
        planet: "express",
        prompt: "What did that bring up for you?",
        explanation: "You can name the feeling without deciding what everyone meant.",
      },
      {
        planet: "explore",
        prompt: "What are the possible explanations, including ones that are not about you?",
        explanation: "More than one story can fit the same screenshot.",
      },
      {
        planet: "stand",
        prompt: "Is there anything you actually want to ask or say, or do you want space first?",
        explanation: "You do not have to confront anyone to take this seriously.",
      },
      {
        planet: "connect",
        prompt: "If you did bring it up, how could you say what you noticed without accusing?",
        explanation: "A clear observation is easier to hear than a verdict.",
      },
      {
        planet: "explore",
        prompt: "What would help you feel steadier, whether or not anyone replies?",
        explanation: "Your next step can be about you, not only about them.",
      },
    ],
  }),
  defineOrbit({
    orbitKey: "digital_pressure_to_look_perfect",
    title: "The Pressure to Look Perfect",
    regionKey: "life_in_a_digital_world",
    shortDescription: "Photos, grades, or a profile started to feel like a test.",
    situation: "You feel pressure to look more put-together than you feel.",
    openingTitle: "The Pressure to Look Perfect",
    openingBody:
      "Looking perfect and being real are often different jobs. You get to decide how much of each you want.",
    sortOrder: 5,
    questions: [
      {
        planet: "explore",
        prompt: "Where do you feel the pressure to look perfect most strongly?",
        explanation: "Name the place: photos, school, a group chat, or somewhere else.",
      },
      {
        planet: "express",
        prompt: "What do you edit, hide, or overthink before other people see it?",
        explanation: "You can describe the habit without sharing anything private.",
      },
      {
        planet: "explore",
        prompt: "Whose standards are those, and which ones do you actually agree with?",
        explanation: "Not every standard you feel is one you chose.",
      },
      {
        planet: "stand",
        prompt: "What is one thing you could leave imperfect on purpose?",
        explanation: "A small experiment is enough.",
      },
      {
        planet: "connect",
        prompt: "How would you tell a friend you are tired of performing?",
        explanation: "Practice saying it simply.",
      },
      {
        planet: "explore",
        prompt: "What would looking like yourself include that looking perfect leaves out?",
        explanation: "Specific details beat a slogan.",
      },
    ],
  }),
  defineOrbit({
    orbitKey: "digital_fear_of_missing_out",
    title: "Fear of Missing Out",
    regionKey: "life_in_a_digital_world",
    shortDescription: "Plans are happening, and you keep checking.",
    situation: "You keep worrying you are missing something.",
    openingTitle: "Fear of Missing Out",
    openingBody:
      "Missing out is a real feeling. It gets louder when every plan is visible.",
    sortOrder: 6,
    questions: [
      {
        planet: "explore",
        prompt: "What are you afraid of missing right now?",
        explanation: "Name the specific thing, not a general fear.",
      },
      {
        planet: "express",
        prompt: "What happens in your body or thoughts when you see the plans?",
        explanation: "Describe the reaction in ordinary words.",
      },
      {
        planet: "explore",
        prompt: "What do you actually want: to be there, to be included, or to stop checking?",
        explanation: "Those are different wants.",
      },
      {
        planet: "stand",
        prompt: "If you cannot or do not want to go, how would you say that?",
        explanation: "You can decline without writing a legal brief.",
      },
      {
        planet: "connect",
        prompt: "How could you make a plan of your own, even a small one?",
        explanation: "FOMO often shrinks when your own time has a shape.",
      },
      {
        planet: "explore",
        prompt: "What would you do with the next hour if you put the phone down?",
        explanation: "A concrete alternative is more useful than a lecture.",
      },
    ],
  }),
  defineOrbit({
    orbitKey: "digital_being_myself_online",
    title: "Being Myself Online",
    regionKey: "life_in_a_digital_world",
    shortDescription: "Your online version and your real one do not quite match.",
    situation: "You are figuring out how much of yourself to show online.",
    openingTitle: "Being Myself Online",
    openingBody:
      "You do not owe the internet a full self. You also do not have to become a different person to be liked.",
    sortOrder: 7,
    questions: [
      {
        planet: "explore",
        prompt: "How is the you people see online different from the you in real life?",
        explanation: "Describe the difference without ranking which one is better.",
      },
      {
        planet: "express",
        prompt: "What part of you feels easiest to show, and what part feels harder?",
        explanation: "You can stay general. No private details required.",
      },
      {
        planet: "explore",
        prompt: "What are you hoping people will think if you post a certain way?",
        explanation: "The hoped-for reaction is useful information.",
      },
      {
        planet: "stand",
        prompt: "What is one boundary you want around what you share?",
        explanation: "A boundary can be about privacy, timing, or tone.",
      },
      {
        planet: "connect",
        prompt: "How would you explain that boundary to a friend who wants you to post more?",
        explanation: "Practice a short, clear no.",
      },
      {
        planet: "explore",
        prompt: "What would being yourself online look like if likes were not the point?",
        explanation: "Keep it specific to you.",
      },
    ],
  }),
  defineOrbit({
    orbitKey: "digital_when_a_group_chat_gets_mean",
    title: "When a Group Chat Gets Mean",
    regionKey: "life_in_a_digital_world",
    shortDescription: "Jokes, screenshots, or comments crossed a line.",
    situation: "A group chat or comment thread turned mean.",
    openingTitle: "When a Group Chat Gets Mean",
    openingBody:
      "Mean messages can move fast. You still get to decide whether and how to respond.",
    sortOrder: 8,
    questions: [
      {
        planet: "explore",
        prompt: "What happened in the chat or comments?",
        explanation: "Stick to what was said or done.",
      },
      {
        planet: "express",
        prompt: "What was hard about it for you?",
        explanation: "You can describe the impact without diagnosing anyone.",
      },
      {
        planet: "explore",
        prompt: "What do you know for sure, and what are you guessing about people's intentions?",
        explanation: "Intent is often unclear in text.",
      },
      {
        planet: "stand",
        prompt: "What would you want to say, if you chose to say something?",
        explanation: "You can also choose not to reply. Both are allowed.",
      },
      {
        planet: "connect",
        prompt: "If someone else was the target, how could you check on them privately?",
        explanation: "Support does not require joining the pile-on or fixing everything.",
      },
      {
        planet: "stand",
        prompt: "What would help you leave, mute, or step back if the chat stays unkind?",
        explanation: "Protecting your attention is a valid next step.",
      },
    ],
  }),
  defineOrbit({
    orbitKey: "digital_feeling_pressure_to_reply",
    title: "Feeling Pressure to Reply",
    regionKey: "life_in_a_digital_world",
    shortDescription: "Messages keep arriving, and silence feels risky.",
    situation: "You feel pressure to reply quickly.",
    openingTitle: "Feeling Pressure to Reply",
    openingBody:
      "A fast reply can be kind. It is not a requirement for being a good friend.",
    sortOrder: 9,
    questions: [
      {
        planet: "explore",
        prompt: "Whose messages make you feel you have to answer right away?",
        explanation: "Name the situation without blaming anyone.",
      },
      {
        planet: "express",
        prompt: "What do you worry will happen if you reply later?",
        explanation: "Say the worry out loud so you can look at it.",
      },
      {
        planet: "explore",
        prompt: "Which of those worries are facts, and which are guesses?",
        explanation: "A delayed reply is not automatically a rejection.",
      },
      {
        planet: "stand",
        prompt: "How would you tell someone you will reply when you can?",
        explanation: "A short, honest line is enough.",
      },
      {
        planet: "connect",
        prompt: "What kind of reply pace feels fair to you when you are the one waiting?",
        explanation: "Your own standard can help you set one for yourself.",
      },
      {
        planet: "explore",
        prompt: "What would a reasonable reply habit look like for you this week?",
        explanation: "Aim for workable, not perfect.",
      },
    ],
  }),
  defineOrbit({
    orbitKey: "digital_taking_a_break_from_the_feed",
    title: "Taking a Break from the Feed",
    regionKey: "life_in_a_digital_world",
    shortDescription: "Scrolling is taking more than it gives.",
    situation: "You are thinking about spending less time on the feed.",
    openingTitle: "Taking a Break from the Feed",
    openingBody:
      "A break can be an hour, a weekend, or a change in how you use an app. You do not have to disappear.",
    sortOrder: 10,
    questions: [
      {
        planet: "explore",
        prompt: "What has the feed been doing to your attention or mood lately?",
        explanation: "Describe what you notice, not what you think you should notice.",
      },
      {
        planet: "express",
        prompt: "What do you get from scrolling, even when it also drains you?",
        explanation: "Both can be true.",
      },
      {
        planet: "explore",
        prompt: "What are you hoping a break would change?",
        explanation: "A specific hope is easier to test.",
      },
      {
        planet: "stand",
        prompt: "What would a realistic break look like for you?",
        explanation: "Pick a version you could actually try.",
      },
      {
        planet: "connect",
        prompt: "How would you tell friends you might reply slower for a bit?",
        explanation: "A heads-up can reduce the pressure to stay constantly available.",
      },
      {
        planet: "explore",
        prompt: "What would you want to notice after a day with less scrolling?",
        explanation: "Curiosity is enough. You do not have to promise a transformation.",
      },
    ],
  }),
];
