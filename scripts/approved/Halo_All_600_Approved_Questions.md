# Halo — Approved 600-question bank

**Approved content for Cursor implementation | 600 regular practice questions**

- Four planets, 150 questions each, five levels with 30 questions each.
- Each level contains 15 real-life scenarios and 15 introspective questions.
- Reference numbers are local to each planet; the unique review key is the planet name plus the reference number.
- Import the exact approved question wording. Map to existing stable prompt IDs, preserve historical snapshots and session metadata, and do not change the 50 guided scenarios or their 300 questions.
- Keep the existing eligibility, privacy, and youth-safety controls. Implement and test on halo-testing only; do not commit, push, or deploy before explicit owner approval.

## Halo — Express question bank

**Approved wording | 150 questions | Ages 13+**

Express helps users put thoughts, experiences, ideas, and self-described feelings into words. It emphasizes authenticity, creative expression, storytelling, and communicating meaning. It does not assess personality, diagnose emotional states, or require personal disclosure.

Each level contains 30 questions: 15 real-life scenarios and 15 introspective questions. Difficulty rises through communication complexity, not pressure to reveal increasingly private experiences. Users may skip any regular question. Scenario prompts below are standalone regular-bank questions, not replacements for the existing 50 guided scenarios.

The reference numbers are review identifiers only. Cursor must map approved wording onto existing prompt IDs and preserve historical prompt snapshots.

### Level 1 — Finding words
Low-pressure opportunities to express preferences, observations, and everyday experiences.

#### Real-life scenarios
001 | A friend asks what made you smile today. Tell them about one small moment and why it stood out.
002 | Someone asks you to recommend a song, book, or show you enjoy. How would you explain what makes it good?
003 | You're meeting someone new at school, work, or a shared activity. They ask what you enjoy doing in your free time. Introduce an interest you would genuinely enjoy sharing.
004 | Your family asks what you would like to do together this weekend. Describe a plan that would mean something to you.
005 | A friend asks what you hope will be different in the next chapter of your life. How would you explain why that change matters to you?
006 | Someone asks how your day went, and the usual answer of "fine" doesn't quite capture it. What else could you say?
007 | You receive a compliment about something you worked hard on. How would you respond in a way that feels natural?
008 | A friend asks what you think of their new creative project. Give them an honest, kind response about what stands out.
009 | A group of people you know is sharing recommendations for weekend activities. Describe one you think others might enjoy and why.
010 | A relative asks what you're looking forward to this month. Explain your answer beyond simply naming an event.
011 | A community group asks why people should make time for creativity when life gets busy. What would you say?
012 | You have a photo of an ordinary moment you really like. Describe what was happening and why you wanted to remember it.
013 | A friend asks you to teach them something you're good at. Explain the first step and why you enjoy it.
014 | Someone asks what is missing from an event you're helping organize. Suggest one creative idea and explain its appeal.
015 | A younger cousin asks you what your favorite part of being your age is. What would you tell them?

#### Introspective questions
016 | What is a small detail that can make an ordinary day feel special to you?
017 | When is it easiest for you to talk about something you care about?
018 | What kind of story do you find yourself telling again and again?
019 | What is an interest you could talk about for much longer than people might expect?
020 | What is something about your everyday life that you wish people noticed more?
021 | Think of a recent moment when your words came out exactly as you wanted. What helped?
022 | What kind of compliment means the most to you, and why?
023 | Describe a recent experience you would enjoy sharing with someone who wasn't there.
024 | What is one topic that makes you especially curious?
025 | What do you enjoy making, creating, or imagining, even if you are not an expert at it?
026 | How do you decide whether to share an idea as soon as it occurs to you or keep thinking about it?
027 | What is a quality you appreciate in the way someone you admire tells stories?

028 | What is something you would feel comfortable saying in a small group but might hesitate to say in a larger one?
029 | How does it feel when someone gives you enough time to finish a thought without interrupting?
030 | What makes a conversation feel natural rather than like something you have to get right?

### Level 2 — Making meaning
Connecting experiences to what matters, articulating opinions, and communicating with more detail.

#### Real-life scenarios
031 | Your grandparent is turning 80, and you've been invited to give a heartfelt speech. What would you say?
032 | A friend asks why a particular memory means so much to you. Describe the moment and what makes it memorable.
033 | You finish a creative project that didn't turn out exactly as planned. How would you introduce it to someone?
034 | A teacher, mentor, or team leader asks what you learned from an experience that surprised you. Explain what changed in your thinking.
035 | Someone asks why you care about an issue that other people rarely discuss. How would you explain your interest?
036 | A family member wants to know what you have been working toward lately. Describe your goal and why it matters.
037 | You're invited to introduce a guest speaker whom you admire. What would you say about their work and why it deserves attention?
038 | You discover a piece of music that expresses something you've struggled to put into words. How would you explain its meaning to a friend?
039 | Your group needs a name and identity for a creative project. Pitch an idea that captures what you hope to communicate.
040 | Someone asks why you prefer a particular tradition, ritual, or routine. What makes it meaningful to you?
041 | You're telling a friend about a moment that was funny only once you understood the context. How would you bring that moment to life?
042 | A group you belong to is sharing short stories about moments that made people proud. Share one contribution you would be comfortable making.
043 | A friend asks what a good weekend looks like to you, rather than what other people think it should look like. What would you describe?
044 | Two friends disagree about the meaning of a movie you all watched. What did you take away from it, and why?
045 | You're introducing yourself in an interview or a new group. Beyond your experience and achievements, what would you want someone to understand about you?

#### Introspective questions
046 | What is the difference between enjoying an activity and feeling that it represents something important to you?
047 | What is a memory that has become more meaningful over time? What changed about the way you remember it?
048 | Which kinds of questions make you want to give a more thoughtful answer, and why?
049 | What is a skill you have improved at that you rarely give yourself credit for?
050 | What is something you used to enjoy that you would like to revisit?
051 | When you describe a success, do you tend to talk about the result, the effort, or the people involved? What matters most to you?
052 | What is something you are curious about but haven't yet found the right words to explain?
053 | Think of a person who expresses enthusiasm in a way you admire. What do they do that makes it engaging?
054 | What is an everyday experience that reveals something about what you value?
055 | How has a story, artwork, film, or song helped you express an idea?
056 | What is the difference between giving an interesting answer and giving an answer that feels genuinely yours?
057 | What do you wish you were asked about more often?

058 | What have you learned about yourself from trying something you had never done before?
059 | What makes an apology, thank-you, or compliment feel sincere to you?
060 | What is a small idea you've kept to yourself because you didn't think it was important enough to share?

### Level 3 — Expressing yourself honestly
Explaining more nuanced experiences without requiring vulnerability or personal disclosures.

#### Real-life scenarios
061 | A friend asks why you have been quieter than usual. How could you answer honestly while sharing only what you feel comfortable sharing?
062 | You are excited about an opportunity, but also unsure whether you are ready for it. Explain both feelings to someone you trust.
063 | You're practicing a presentation and realize the words in your notes don't quite reflect what you think. How would you explain the idea in a way that feels more like you?
064 | A friend asks about something you were looking forward to that didn't happen. How would you explain why it mattered to you?
065 | You spoke up during a discussion and felt proud of yourself, even though nobody reacted. How would you describe that moment to someone you trust?
066 | You are introducing an unfinished piece of art, writing, or music to a group. How would you describe what you're trying to create?
067 | Someone asks what you learned from a mistake. How would you talk about it without making the mistake define you?
068 | Someone you're working with asks why you chose an unusual approach to a project. Explain the thinking behind your decision.
069 | A person you admire asks what you hope to learn from them. Describe something specific, rather than giving a rehearsed compliment.
070 | You tell a friend about a rough day, and they immediately start offering advice. If what you really need is someone to listen, what could you say?
071 | Someone asks whether you're looking forward to a big event. You have mixed thoughts about it. What could you say that reflects both sides?
072 | You're asked to describe a time when you changed your mind. How would you explain what influenced you without putting down your past self?
073 | You want to thank a teacher, mentor, coach, colleague, or friend for something they did that they may not remember. What would you tell them?
074 | A friend asks what kind of support would help when you're working on a difficult task. How could you explain your preference?
075 | You are recording a short message to introduce a cause you care about. What would you want listeners to understand about why it matters personally?

#### Introspective questions
076 | Is there a thought you find easier to express in writing than out loud? What makes the two experiences different?
077 | What does being honest about an experience mean when you have more than one feeling about it?
078 | What is something you have found difficult to explain because the experience doesn't fit into a simple answer?
079 | When do you feel pressure to give the answer people expect rather than the answer you actually think?
080 | Think of a moment someone understood what you meant without needing a long explanation. What made that possible?
081 | What is something about your interests that has changed as you've grown older?
082 | Which parts of your personality are easiest for you to express through what you create or do?
083 | What is something you appreciate but rarely find a chance to say aloud?
084 | What's the difference between describing a moment and explaining why it mattered?
085 | How do you decide what to keep private and what you would like to share?
086 | Think of a conversation that helped you find words for something you hadn't considered before. What made it useful?
087 | What is an opinion you have that is difficult to explain briefly? What would you like someone to understand about it?

088 | Have you ever made something sound less important to you because you worried someone else wouldn't understand? What would you have wanted to say instead?
089 | What makes expressing disappointment different from complaining? How could you talk about disappointment in a way that feels true to your experience?
090 | When you're excited about something and the people around you aren't, how do you decide whether to keep sharing it?

### Level 4 — Speaking with purpose
Communicating nuanced ideas, values, and experiences in more challenging contexts.

#### Real-life scenarios
091 | A group invites you to share a personal story, but you'd rather keep some details private. Tell a version you feel comfortable sharing that still conveys its meaning.
092 | You're speaking at an event celebrating a team you belong to. How would you describe a moment of growth without overlooking the people who supported you?
093 | Someone asks why an achievement matters to you beyond the award or recognition. How would you describe its deeper significance?
094 | A topic you care about is being discussed in a way that feels overly simplistic. Share a more nuanced explanation of what you think is missing.
095 | A friend asks why you've stopped doing something you once enjoyed. How would you explain the change without needing to justify every detail?
096 | You're presenting an idea to people with little background in your subject. How would you help them understand why it matters in everyday life?
097 | Someone asks you to describe a challenging experience that taught you something. Choose an example you feel comfortable sharing and explain what you took from it.
098 | Your community is collecting ideas for improving young people's well-being. Share one change you care about and explain why.
099 | A person important to you is moving away. You want to communicate what their presence has meant to you. What would you say?
100 | A discussion at school, work, or in your community focuses entirely on results and achievements. Share why a less visible kind of progress might deserve recognition.
101 | Someone tells you that your creative work means something to them you never intended. How would you describe your own intention while respecting their interpretation?
102 | You're invited to explain a tradition or experience from your background. How would you help others understand what it means to you personally?
103 | A friend asks what you mean when you say you want to feel more confident. Give an explanation that is specific to your own experience.
104 | You're introducing yourself to a group working on an issue you care about. What would you share about what motivates you?
105 | A discussion about social media becomes focused only on its harms. Explain one benefit you value and one concern you think deserves attention.

#### Introspective questions
106 | How do you distinguish an opinion you truly hold from one you've learned to express because it sounds impressive?
107 | What is a form of expression that helps you communicate things that ordinary conversation sometimes misses?
108 | Think of a time your understanding of an experience changed after talking about it. What did the conversation add?
109 | What does it mean to speak authentically while still considering how your words might affect someone else?
110 | When you think about what makes a story memorable, what matters more to you than sounding polished?
111 | What is an aspect of your identity you enjoy expressing, and what makes it feel meaningful?
112 | What is an idea you have been developing that you would like to explain more confidently?
113 | How do you want someone to respond when you share a complicated experience that doesn't have a simple solution?
114 | What is something about personal growth that you think deserves more attention than visible achievements?
115 | What kind of message do you hope your creative work, actions, or words communicate to others?
116 | Have you ever felt that an experience was difficult to describe because familiar words didn't quite capture it? How might you describe it differently?
117 | What would make you feel that a conversation had been successful, even if you didn't express every thought perfectly?

118 | What do you wish more people understood about the difference between being confident and having something meaningful to say?
119 | Think about a time someone expressed an idea very differently from you. What did you learn about the different ways people can communicate the same thing?
120 | What makes you feel safe enough to express an uncertain or unfinished thought instead of waiting until you have a perfect answer?

### Level 5 — Owning your voice
Expressing complex ideas and meaningful experiences with clarity, authenticity, and choice.

#### Real-life scenarios
121 | You are invited to give a speech about something you wish young people heard more often. What message would you want to leave with them?
122 | Someone you trust asks what a recent experience has been like from your point of view, rather than how it looked from the outside. What would you want them to understand?
123 | A friend asks how an important change has affected the way you see yourself. Share whatever part of that story you feel comfortable telling.
124 | You are sharing a creative project inspired by a personal experience. How would you explain its significance without revealing more than you want to?
125 | Someone compliments the outcome of a long project but doesn't know about the work involved. How could you describe what the process meant to you?
126 | Someone just starting out feels pressure to sound impressive all the time. What would you want to tell them about expressing themselves?
127 | You want to write a spoken thank-you to someone whose quiet encouragement made a difference. What moments would you recognize?
128 | You're participating in a discussion where people demand a simple answer to a complicated issue. How would you explain your view without pretending to have all the answers?
129 | A friend asks what you wish people understood about growing up with constant social media. What would you communicate from your own observations?
130 | You are invited to tell a story about an ordinary moment that changed your understanding of something important. What would you share?
131 | Someone wants you to sum up your interests in a single label, but that feels incomplete. How would you describe the different things that matter to you?
132 | You're speaking at a celebration for people who have helped you grow. How would you acknowledge individual contributions in a way that feels genuine?
133 | You have a proposal for a meaningful change at school, at work, or in your community. Explain what inspired it and what you hope it would achieve.
134 | You are recording a message to listen to a year from now. What would you want to remember about what you care about today?
135 | Someone asks you what you wish you'd known before starting something meaningful. How would you share your experience with honesty and encouragement?

#### Introspective questions
136 | What does having a voice mean to you beyond being able to speak loudly or clearly?
137 | Is there a difference between the things you are good at and the things you most want to express? How would you describe that difference?
138 | What is something you've learned about being understood that you wish you could have known earlier?
139 | How has the way you tell a story about yourself changed over time?
140 | What is a belief or value you would like to explain in your own words, without relying on familiar slogans?
141 | How do you balance wanting to be understood with accepting that others may interpret your words differently?
142 | What is something you have become more comfortable admitting you don't know?
143 | What kind of recognition feels meaningful to you, and what kind feels less important than it once did?
144 | How does your sense of purpose influence what you choose to share with others?
145 | What is one thing you want your future self to feel comfortable expressing that is difficult to put into words today?
146 | If you think about the people and experiences that have influenced your voice, which influence would you like to carry forward and why?
147 | How would you describe the kind of communicator you hope to become without measuring yourself against someone else?

148 | How would your conversations change if you stopped worrying about whether every thought sounded interesting or intelligent?
149 | What is something meaningful you have learned through expressing yourself that you could not have learned by keeping your thoughts to yourself?
150 | What would you like to be able to communicate more honestly in the next chapter of your life, and what might help you begin?

### Implementation notes

- These are 150 regular prompts; the existing guided scenarios and their 300 questions remain unchanged.
- Level progression should not force users to disclose private, traumatic, or identifying experiences. Offer skip/refresh and permission to answer hypothetically.
- Use the current planet and level structure after approval. Do not assign new production IDs or rewrite historical snapshots.
- Feedback should engage with the specific answer, help develop the idea when useful, and avoid assigning an experiment or a problem where none exists.
- Do not deploy this draft before the owner approves the wording.

---

## Halo — Stand question bank

**Approved wording | 150 questions | Ages 13+**

Stand helps users communicate their needs, advocate for themselves, express disagreement, make independent choices, and set boundaries with respect for themselves and others.

Each level contains 15 real-life scenarios and 15 introspective questions. The progression increases interpersonal complexity and culminates in constructive discussion of global and societal issues. It does not increase the expectation that users disclose painful experiences. Users may skip any prompt or answer hypothetically. These are standalone questions; the existing 50 guided scenarios remain unchanged.

Reference numbers are for review only. Map the approved wording to existing prompt IDs without changing historical session snapshots.

### Level 1 — Speaking up in everyday moments

#### Real-life scenarios
001 | A friend borrows your pencil and forgets to return it. What would you say to get it back?
002 | Your group wants to watch a movie you aren't interested in. How would you suggest something you would enjoy, too?
003 | Someone has pronounced your name incorrectly for the third time. How would you correct them?
004 | You're trying to finish your work, but someone keeps talking to you. How could you ask for a few quiet minutes?
005 | A restaurant brings you a meal different from what you ordered. What would you say to the server?
006 | A classmate asks to copy your homework. How would you respond?
007 | Your family asks whether you want to attend an event you would prefer to skip. What would you tell them?
008 | You're in a group discussion and have an idea, but the conversation is moving quickly. How could you find a moment to share it?
009 | A friend asks you to lend them something you would rather keep with you. What would you say?
010 | A teacher, trainer, or group leader explains something you haven't understood, and everyone else appears ready to move on. How could you ask for clarification?
011 | A friend sends several messages while you're busy and expects an immediate reply. What would you say when you have time?
012 | You're making plans with someone who keeps choosing times that don't work for you. How would you suggest a time that does?
013 | Someone gives you a nickname you don't particularly like. How could you let them know?
014 | You're practicing a new activity, and you need more time before trying the next step. What would you tell the person teaching you?
015 | A group votes on a decision, and you are the only person who prefers another option. How would you explain your preference?

#### Introspective questions
016 | What is a small everyday request that feels harder to make than it should?
017 | When do you find it easiest to say what you actually want?
018 | How do you recognize when you need a little more time to think before agreeing to something?
019 | What makes it easier for you to ask someone for help?
020 | What do you usually do when you have something to say but the conversation moves on without you?
021 | What is one preference you sometimes keep to yourself because it seems easier to go along with others?
022 | What is the difference between being considerate and automatically agreeing with someone?
023 | How do you want people to respond when you correct a small misunderstanding?
024 | What is something you would like to become more comfortable asking for?
025 | Think of a time you spoke up about a small concern. What helped you do it?
026 | What makes it difficult to admit that you don't understand something?
027 | How do you decide whether a request is something you genuinely have time for?
028 | What is a limit you can set during a busy day that would make your life a little easier?
029 | What does expressing a preference respectfully look like to you?
030 | Is there a situation where a simple, direct answer would be more helpful than a long explanation?

### Level 2 — Boundaries and everyday confidence

#### Real-life scenarios
031 | A friend repeatedly asks you to send photos from a private conversation. How would you say you aren't comfortable sharing them?
032 | A sibling keeps entering your room without knocking. What would you say about the privacy you need?
033 | Someone makes a joke about you that you don't find funny. How would you let them know?
034 | Your group project partner assigns you most of the work without discussing it first. What would you say?
035 | A friend invites you somewhere when you already planned to rest or catch up on work. How would you decline without overexplaining?
036 | You're uncomfortable being tagged in a social media post. How could you ask the person to remove the tag?
037 | A peer keeps interrupting you while you're trying to explain an idea. What would you say to finish your thought?
038 | Your coach or activity leader asks you to take on an additional responsibility, but your schedule is full. How would you respond?
039 | A friend shares something you told them in confidence. How would you explain the boundary you want them to respect?
040 | Someone expects you to apologize for having a different opinion. What would you say?
041 | Someone assumes you'll always be available to help them with their work. How would you explain when you're available and when you aren't?
042 | A friend wants you to join a group chat you're not interested in being part of. How would you respond?
043 | You're asked to perform or present something before you have enough notice to prepare. What could you say about what you need?
044 | Someone repeatedly comments on your clothing or appearance, and you'd rather they didn't. How would you communicate that?
045 | Your friends want you to spend money on a plan that is outside your budget. How could you suggest a more affordable alternative?

#### Introspective questions
046 | What is a personal boundary that you wish others understood without needing to be reminded?
047 | When do you feel the need to give more reasons than necessary for saying no?
048 | How can you tell the difference between helping someone freely and helping because you feel pressured?
049 | What does respect for your time look like in a friendship?
050 | What is one thing you would like people to ask permission for rather than assume?
051 | Think of a situation where you wanted to finish speaking but stopped instead. What might have helped?
052 | What makes an apology feel appropriate, and when might one be unnecessary?
053 | What is a reasonable way to respond when someone disagrees with a boundary you've set?
054 | How do you know when an extra responsibility is genuinely manageable?
055 | What has helped you decide what personal information you are comfortable sharing?
056 | What is one step you could take to protect time for an activity that matters to you?
057 | Which kind of request feels harder for you: asking someone to do something or asking them to stop doing something?
058 | What would you want someone to understand if you declined their invitation?
059 | How can you communicate a limit while still showing that you care about the other person?
060 | What is a boundary you have learned by noticing what makes you uncomfortable?

### Level 3 — Advocating for yourself

#### Real-life scenarios
061 | You contributed an idea to a group project, but another person receives all the credit. How would you address the situation?
062 | You think a teacher or supervisor has misunderstood your contribution to a project. How would you explain your concern and ask them to reconsider?
063 | A friend says you're overreacting after you ask them to stop making a particular joke. How would you respond?
064 | You want to audition for a role or try out for a team, but someone encourages you to choose a safer option instead. What would you say?
065 | A group makes plans based on the assumption that you're available every afternoon. How would you correct that assumption?
066 | You receive feedback on your work that you find confusing rather than helpful. What questions could you ask to make it more useful?
067 | Someone in a group chat expects everyone to make fun of another person in the group. How would you express that you don't want to participate?
068 | Your friend wants you to cancel a commitment you made to someone else because a more exciting plan came up. What would you tell them?
069 | A group leader assigns roles, and you would like a chance to lead a different part of the project this time. How could you make that request?
070 | You are offered an opportunity that sounds impressive, but the expectations are unclear. What would you ask before accepting?
071 | A friend keeps bringing up a story about you that you would rather not have shared publicly. What would you say to them in private?
072 | Your group keeps making decisions before you have had a chance to contribute. How would you ask for a fairer process?
073 | Someone disagrees with something you posted online and responds rudely. How would you communicate your point or decide not to engage?
074 | You're struggling to meet a deadline because several commitments have collided. How would you ask for an extension while explaining your plan?
075 | A family member compares your achievements with someone else's. How could you explain what kind of encouragement would actually help you?

#### Introspective questions
076 | What stops you from asking for credit when you have contributed something meaningful?
077 | How do you react internally when someone questions a decision you've already thought carefully about?
078 | What is the difference between receiving constructive feedback and accepting criticism that does not help you grow?
079 | When might asking a question be a stronger choice than immediately defending yourself?
080 | What makes it easier to ask someone in a position of authority for a fair chance or an explanation?
081 | When have you prioritized fitting in over expressing an opinion you genuinely held?
082 | What is something you would like to accomplish even if it doesn't impress other people?
083 | How do you tell when an obligation is preventing you from doing something you have already committed to?
084 | What does taking responsibility for a mistake look like without taking responsibility for things that weren't your fault?
085 | What is one kind of encouragement that makes you feel more capable of trying something difficult?
086 | How do you handle a situation where someone mistakes your quietness for agreement?
087 | What is a fair way to handle disagreement when everyone in a group contributed different amounts of effort?
088 | What would make it easier to explain that you need more support on an assignment or project?
089 | When is choosing not to respond a form of standing up for yourself?
090 | What is one thing you want to advocate for more confidently in the next few months?

### Level 4 — Standing firm and owning your decisions

#### Real-life scenarios
091 | A close friend tries to guilt you into attending something after you've already declined. How would you repeat your decision without starting an argument?
092 | A group pressures you to share a screenshot that would embarrass another person. What could you say, and what could you do if they keep pushing?
093 | You notice that the same person is regularly left out when your group makes decisions. How could you speak up without speaking on that person's behalf?
094 | Your family expects you to take on several commitments alongside school, work, or other responsibilities. How would you explain what you can realistically take on?
095 | Someone asks you to take a public position on a disagreement you don't know enough about. What would you say?
096 | A friend insists you prove your loyalty by excluding someone else. How would you respond to that expectation?
097 | A friend makes a comment about your body or eating habits that you don't welcome. What could you say to set a clear limit?
098 | A person you admire encourages you to pursue a path that doesn't match what you want. How could you appreciate their advice while explaining your own choice?
099 | You're uncomfortable with a proposed activity at a gathering, but other people say you're ruining the mood. How could you decline and find a safe way to leave if needed?
100 | A friend wants you to keep a secret about a situation that may put someone at risk. How would you explain why getting help from a trusted adult or another appropriate support person matters?
101 | You are offered a leadership role, but the group expects you to continue a practice you believe is unfair. How would you bring up your concern?
102 | Someone makes a public assumption about your identity, interests, or abilities that does not reflect how you see yourself. How could you correct it without feeling obliged to explain everything?
103 | A close friendship has developed a pattern in which your boundaries are repeatedly ignored. How would you describe the pattern and decide what you need next?
104 | Someone pressures you to publicly defend a decision you made privately. How could you explain what you are willing to discuss and what you are choosing to keep private?
105 | You realize that an activity you committed to no longer fits your goals or available time. How would you discuss leaving or adjusting your role responsibly?

#### Introspective questions
106 | What is the difference between making a compromise and abandoning something important to you?
107 | How can you recognize pressure even when it comes from someone whose approval you value?
108 | What is a value you want to hold onto during disagreements, even when you feel frustrated?
109 | How do you decide whether to address someone's comment immediately or return to the conversation later?
110 | What would help you remain respectful while being clear that your decision is not up for discussion?
111 | When might it be appropriate to ask a trusted adult, mentor, or professional for help with a difficult situation rather than handle it alone?
112 | What would you want to remember if someone misunderstood your decision to take care of your own needs?
113 | How do you distinguish a disagreement that can be worked through from a conversation you would rather leave?
114 | What makes it difficult to express a boundary more than once after someone has ignored it?
115 | How could you handle the possibility that someone may dislike a decision you still think is right for you?
116 | How do you distinguish standing up for yourself from needing to win every disagreement?
117 | What are the signs that you have advocated for yourself effectively, even when you did not receive the outcome you wanted?
118 | What would it mean to remain true to your values while being willing to reconsider your opinions?
119 | How do you want to respond when someone interprets your assertiveness as rudeness?
120 | What does confidence look like when it involves admitting a mistake, changing your mind, or asking for support?

### Level 5 — Speaking up on global issues

#### Real-life scenarios
121 | You're on a youth panel discussing climate change. Some participants want immediate action, while others are worried about the costs of proposed changes. What would you argue should be prioritized, and why?
122 | Your school, campus, workplace, or community is considering reducing single-use plastic, but people disagree about cost and convenience. What would you say at the discussion?
123 | You're invited to propose one way to improve access to education for young people around the world. What would you propose, and why?
124 | A community forum is asking teens and young adults what would make mental health support easier to access. What change would you advocate for?
125 | A popular social media platform is deciding whether to introduce stronger privacy protections for teenagers. What would you want its leaders to consider?
126 | A group discussion turns to food insecurity. If you could ask your local community to take one realistic action, what would you suggest?
127 | Someone shares an alarming news story in a discussion without checking whether it is true. How would you raise the issue without dismissing their concerns?
128 | A youth conference is discussing how communities can support people displaced from their homes. What principle or practical step would you want decision-makers to consider?
129 | Someone from another country says people often make assumptions about their culture. You're invited to suggest ways your community could encourage greater understanding. What would you say?
130 | You are asked to recommend how a school should use AI while protecting students' opportunities to learn independently. What would you propose?
131 | A company is accused of treating workers unfairly. Your friends disagree about whether consumers should stop buying its products. What position would you take, and what information would help you decide?
132 | You're invited to speak about accessibility in public spaces. What change would you advocate for, and whose experiences would you want to learn from?
133 | A community has limited funding for projects that address clean water, education, or environmental protection. How would you explain which project you think deserves priority?
134 | A youth council is discussing how to reduce hateful comments and harassment online without silencing respectful disagreement. What approach would you support?
135 | Imagine you are giving a one-minute address to an international youth conference. Choose a global issue you care about and explain what you want leaders to do and why.

#### Introspective questions
136 | What global issue do you care about most right now, and what first drew your attention to it?
137 | How do you decide whether a cause deserves your support when people you respect disagree about it?
138 | What responsibility, if any, do individuals have to address environmental problems compared with governments and businesses?
139 | What do you think a fair education should look like, regardless of where a young person grows up?
140 | How should society balance the benefits of social media with the pressures and risks young people experience online?
141 | How would you define fairness when people begin with very different resources or opportunities?
142 | What is one way young people can participate meaningfully in decisions that affect their lives?
143 | What makes an argument about a global problem credible, even when you disagree with its conclusion?
144 | How should people respond to stereotypes about cultures or communities they know little about?
145 | What do you believe technology companies should be responsible for when their products affect people's well-being?
146 | How can nations and communities work together on shared problems when their priorities differ?
147 | What is a global issue you would like to understand better before forming a strong opinion, and what questions would you ask?
148 | Does having the ability to speak publicly about an issue create a responsibility to do so? Why or why not?
149 | How can someone advocate for people whose experiences differ from their own without assuming they know what those people need?
150 | What change would you hope to help create in the world over your lifetime, and what realistic first step could you take?

### Implementation notes

- These are 150 regular prompts. Preserve all existing guided scenarios and their questions.
- Progression reflects communication complexity; it must never require disclosures, confrontation, or putting oneself at risk.
- Preserve the ability to skip, refresh, or answer hypothetically. Avoid requiring contact with someone unsafe.
- When applicable, feedback should help the user communicate a realistic boundary, weigh choices, or ask for support; never pressure the user to confront someone.
- For global issues, encourage thoughtful, respectful arguments, evidence-seeking, and realistic action without steering users toward a required political or ideological view. Do not grade political opinions as confidence or infer personal traits from a position.
- Preserve existing IDs, historical question snapshots, youth-safety protections, and privacy policies.
- Do not deploy before owner approval.

---

## Halo — Connect question bank

**Approved wording | 150 questions | Ages 13+**

Connect helps users build meaningful relationships, initiate conversations, listen with curiosity, support others, navigate exclusion, and repair misunderstandings. It emphasizes mutual respect, authentic connection, and a sense of belonging rather than popularity or approval.

Each level contains 15 real-life scenarios and 15 introspective questions. Progression increases relational complexity, not pressure to disclose private or painful experiences. Users may skip any question or answer hypothetically. These are standalone regular prompts, separate from the 50 existing guided scenarios.

Reference numbers are for review only. Map approved wording to existing prompt IDs and preserve historical question snapshots.

### Level 1 — Starting conversations and finding common ground

#### Real-life scenarios
001 | You arrive at a club meeting where you don't know anyone. What might you say to start a conversation with someone nearby?
002 | Someone new to your group is sitting alone before an activity begins. How could you introduce yourself without making them feel singled out?
003 | You're paired with someone you've never spoken to for a shared task. What would you ask to get to know them a little?
004 | A friend recommends something you have never heard of. How could you show genuine curiosity about why they enjoy it?
005 | You're having lunch with someone new, and the conversation goes quiet. What would you say next?
006 | Someone mentions having the same interest as you, but you aren't sure how much they know about it. How might you keep the conversation going?
007 | You see someone you recognize from a class, previous job, or shared activity but haven't spoken to in months. What would you say to reconnect?
008 | A person at an event offers to introduce you to their friends. How would you introduce yourself in a way that feels natural?
009 | Someone asks about your weekend. How could you answer and also give them a chance to share theirs?
010 | You want to invite someone you recently met to join you for lunch or an activity. What would be a comfortable way to ask?
011 | A person you just met speaks very enthusiastically about a hobby unfamiliar to you. What would you ask them?
012 | Someone you know through school, work, or a shared activity did something thoughtful for you. How could you thank them in a way that feels genuine?
013 | A group is discussing a topic you don't know much about. How would you join the conversation without pretending to know more than you do?
014 | A friend introduces you to someone, and you immediately forget their name. How could you ask again without making the moment awkward?
015 | You've had a nice conversation with someone at an event and would like to stay in touch. What could you say before leaving?

#### Introspective questions
016 | What makes you feel welcome when you enter a room where you don't know many people?
017 | What is something you enjoy being asked about when someone is getting to know you?
018 | What helps you feel more comfortable starting a conversation?
019 | What do you hope someone notices about you during your first conversation together?
020 | When has someone made a small effort to include you that ended up meaning more than they probably realized?
021 | What makes a question feel like genuine curiosity rather than an attempt to fill silence?
022 | How do you prefer someone to approach you when you're sitting alone?
023 | What is a small gesture that makes a conversation feel friendly?
024 | What do you find easier: starting a conversation or keeping one going? What contributes to the difference?
025 | When you meet someone new, what kind of shared experience helps you connect?
026 | Think of a conversation that unexpectedly went well. What helped you relax?
027 | What makes you feel comfortable admitting that you don't know much about a topic?
028 | What would you like to feel more capable of doing in a new social setting?
029 | How do you know when a conversation feels reciprocal rather than one-sided?
030 | What is one simple thing you could do to help someone else feel included this week?

### Level 2 — Listening, empathy, and showing care

#### Real-life scenarios
031 | A friend is excited about an accomplishment that you don't fully understand. How could you celebrate it with them and show interest?
032 | You notice a friend has been unusually quiet recently. How would you check in without pressuring them to explain?
033 | Someone tells you about an experience that was disappointing for them but might not seem important to others. What would you say?
034 | A friend mentions that they're nervous about an upcoming event. How could you ask what kind of support would help?
035 | Someone tells you about a hobby they've spent months learning. How might you respond in a way that recognizes their effort?
036 | A person you care about is having a frustrating day and says they just need to vent. How would you respond?
037 | Someone you know is discouraged after a difficult assignment or project. What could you say without dismissing what they're feeling?
038 | A friend cancels plans because something came up at home. How could you respond without assuming they don't want to spend time with you?
039 | Someone shares an opinion that surprises you. How could you ask about it in a way that helps you understand their reasoning?
040 | A friend says they feel overlooked in a group. How would you listen to their experience and ask what they would find helpful?
041 | You notice someone getting interrupted repeatedly in a conversation. How might you create room for them to finish speaking?
042 | A friend receives news they have mixed feelings about. What could you ask without deciding for them how they should feel?
043 | Someone is proud of themselves for making a small improvement. How could you acknowledge why it matters to them?
044 | A friend tells you they want some time alone. How would you show that you care while respecting their request?
045 | Someone you haven't seen in a while has a lot to share about their life. How would you make room for them while sharing your own experiences?

#### Introspective questions
046 | What helps you feel heard when you share something important?
047 | When someone listens to you well, what do they do that makes the experience different?
048 | How can you tell whether someone wants advice or simply wants to express themselves?
049 | What is a supportive response someone has given you that you still remember?
050 | What is the difference between understanding someone's experience and agreeing with everything they say?
051 | How do you like friends to celebrate good news with you?
052 | What makes an offer of help feel sincere rather than automatic?
053 | When do you find it difficult to listen without immediately trying to fix a problem?
054 | How do you respond when a person experiences a situation differently from you?
055 | What small acts of kindness have helped you feel connected to other people?
056 | What would make you feel comfortable telling a friend that something has been difficult?
057 | How can you show interest in someone without asking questions that are too personal?
058 | What is one way you can give someone your attention when you are both distracted or busy?
059 | What makes a conversation feel emotionally safe enough to share an honest answer?
060 | What does it mean to support someone while allowing them to make their own decisions?

### Level 3 — Friendship, belonging, and online connection

#### Real-life scenarios
061 | You discover that several friends made plans without inviting you. If you wanted to ask one friend about it, what might you say?
062 | A friend introduces someone new into your usual group, and you don't yet know where you fit. How could you make an effort to connect with the new person?
063 | Someone you're friendly with in a group you see regularly never seems to initiate plans outside that setting. How might you invite them to spend time together without pressuring them?
064 | Your closest friend has been spending more time with another group. How might you express that you miss spending time together?
065 | Everyone at lunch is laughing about something that happened when you weren't there. What could you say if you wanted to join the conversation?
066 | You've started at a new school, campus, job, or community and met several friendly people, but none feel like close friends yet. How might you begin building a connection?
067 | A person you usually talk to online hasn't responded for a while. How would you decide whether and how to reach out?
068 | You meet someone with very different interests from yours. How could you learn about their world while sharing a little of your own?
069 | A friend shares photos from a fun gathering online, and you realize you weren't invited. If you wanted to talk about it, how might you approach the conversation?
070 | A friend and you have different expectations about how often you should text. How could you talk about staying connected in a way that works for both of you?
071 | You're invited to spend time with a group, but you're worried you'll feel like an outsider. What might you say or do to make the experience more manageable?
072 | Two people close to you don't know each other, and you would like them both to feel comfortable at a gathering. How would you help them connect?
073 | A person you used to be close with now seems to have different interests. How would you reach out if you wanted to see whether the friendship could evolve?
074 | A friend responds to a sincere message with a short answer that is hard to interpret. How could you respond without assuming the worst?
075 | You're in an online community built around an interest you love. What could you do to create more genuine connections rather than simply collect followers?

#### Introspective questions
076 | What makes someone feel like a close friend to you, rather than simply someone you spend time with?
077 | What do you wish people understood about the experience of being left out?
078 | How does seeing other people's social lives online affect what you expect from your own friendships?
079 | What kinds of shared experiences have helped friendships become closer over time?
080 | How do you decide when to reach out to someone again and when to give them space?
081 | What is the difference between belonging to a group and feeling comfortable being yourself within it?
082 | What makes online communication easier for you, and what might make it more difficult?
083 | Think of a time you were unsure how someone felt about a friendship. What information would have helped you understand the situation better?
084 | How do you like to maintain a friendship when you and the other person have busy schedules?
085 | What qualities help you trust somebody enough to share an experience that matters to you?
086 | When do you feel most connected to people without needing to impress them?
087 | How can you appreciate someone's friendship without expecting to be the center of their social life?
088 | What is the difference between being invited to something and feeling genuinely included?
089 | How do you want your friendships to feel when you are spending time together offline?
090 | Which social situation would you like to approach with a little more confidence, and what would make it easier?

### Level 4 — Misunderstandings, difficult conversations, and repair

#### Real-life scenarios
091 | You realize a joke you made hurt a friend's feelings. How would you acknowledge what happened and apologize?
092 | A friend thinks you ignored them on purpose, but you had been distracted by something else. How could you clear up the misunderstanding?
093 | You and a friend both wanted to choose the activity you were doing together, and neither felt listened to. How might you find a way forward?
094 | A person you care about seems upset after a conversation, but hasn't explained why. How could you ask about it without putting words in their mouth?
095 | You forgot an important plan you made with a friend. How would you take responsibility and offer a realistic way to make it up to them?
096 | A text you meant as a joke was received as an insult. What could you say once you realize how it came across?
097 | Two friends are in conflict and both want you to agree with their version of events. How could you listen without becoming responsible for settling their disagreement?
098 | You and a friend keep having similar arguments about how to make plans. How might you start a conversation about the pattern rather than arguing about only the latest incident?
099 | Someone gives you an apology, but you are not ready to move on from what happened. How might you respond honestly?
100 | Your group project has become tense because everyone is making assumptions about each other's efforts. How could you help the group communicate more clearly?
101 | A friend tells you that something you said made them feel excluded. How would you listen and decide what you could do differently?
102 | You feel that a friend hasn't understood why something they did upset you. How could you explain your experience without assuming they meant to hurt you?
103 | You apologize after a disagreement, but your friend says they need time before talking again. What would you say?
104 | You and someone you care about disagree on an issue that matters to both of you. How could you stay curious about their thinking without pretending you agree?
105 | You hear a rumor about a friend and are unsure whether it's true. How would you decide whether to talk to them, and how would you approach it if you did?

#### Introspective questions
106 | What makes an apology meaningful to you beyond the words "I'm sorry"?
107 | How do you distinguish an honest misunderstanding from a pattern you want to address?
108 | What helps you listen to someone's concern when you feel misunderstood yourself?
109 | When you are upset with a friend, what makes it easier to talk about what happened rather than only what you think they intended?
110 | What would help you feel ready to return to a conversation after an argument?
111 | What does taking responsibility for your part in a disagreement look like without accepting responsibility for everything?
112 | How does seeing a situation from two different people's experiences change what you learn about it?
113 | What is a constructive way to receive an apology if you still need time to decide how you feel?
114 | When might it be helpful to pause a difficult conversation rather than continue trying to solve it immediately?
115 | What makes it hard to admit to a friend that you misunderstood something?
116 | What type of response helps rebuild trust after someone's words or actions cause hurt?
117 | What is the difference between making peace with someone and pretending nothing happened?
118 | How do you know when a disagreement is worth discussing again rather than allowing both people to move on?
119 | What is one thing you could practice to make difficult conversations feel more manageable?
120 | What would you hope two people learn from a conflict even if they still disagree afterward?

### Level 5 — Meaningful relationships and building community

#### Real-life scenarios
121 | A longtime friend and you are becoming different people as your interests and priorities change. How could you talk about the friendship without requiring either of you to stay the same?
122 | A friend is moving away, and you're unsure how your friendship will change. How could you talk about what you hope to maintain?
123 | A club or community group wants to welcome people who don't usually feel included in its activities. What would you suggest to make participation feel inviting?
124 | Someone you care about has a demanding schedule and can't spend as much time with you as before. How could you talk about maintaining your connection realistically?
125 | You learn that someone in your group has felt excluded for a while but hasn't wanted to raise it. How might you work with others to make the group more welcoming without speaking for that person?
126 | You're helping organize an event that brings together people from different backgrounds. What could you do so people have meaningful opportunities to get to know one another?
127 | A friend says they are uncertain about whether they want to continue a friendship after a difficult period. How might you respond with honesty and respect for their choice?
128 | Someone who has recently entered a new stage of life asks for advice because they haven't found friends they feel comfortable around yet. What possibilities would you share?
129 | A friendship has become mostly about comparing grades, career progress, accomplishments, or opportunities. How could you introduce other ways to connect?
130 | Your community is discussing how to create more opportunities for teens and young adults to form friendships offline. What idea would you share?
131 | A group of friends is trying to reconnect after a long period of disagreement. What kind of conversation or activity might help them begin rebuilding their connection?
132 | Someone shares that they feel isolated even though they're around people throughout the day. How could you respond, and what options could you offer if they want support?
133 | You are working with people whose life experiences differ from yours. How could you learn from them while avoiding assumptions about what they represent?
134 | A friend tells you they're going through something beyond what you know how to help with. How could you show care while encouraging them to seek appropriate help from a trusted adult, support person, or qualified professional?
135 | Imagine you are creating a community project that helps young people feel seen and included. What would it do, and how would you make it genuinely welcoming?

#### Introspective questions
136 | How does a meaningful friendship change as the people in it change?
137 | What does mutual effort look like to you in a close relationship?
138 | How do you distinguish a desire for connection from a desire to be liked by everyone?
139 | What would it mean to maintain a friendship while accepting that the other person has a life and priorities of their own?
140 | How do you want to respond when someone asks for a level of support you aren't equipped to give?
141 | What qualities make a group feel welcoming even to people who are different from one another?
142 | How can you make room for new relationships in your life while still appreciating older ones?
143 | What does it mean to respect someone's choice about how close they want a relationship to be?
144 | What do you think communities can do to make it easier for people to find meaningful connections without having to prove they belong?
145 | How have different relationships helped you understand what matters to you in the way you treat other people?
146 | What is the difference between being surrounded by people and having someone with whom you feel genuinely understood?
147 | What is a way you could contribute to a culture of belonging in a space you are already part of?
148 | How can two people maintain a connection when they hold different beliefs, interests, or priorities?
149 | What have you learned about the importance of both giving and receiving support in relationships?
150 | What kind of friend or community member would you like to become, and what small action could help you move toward that goal?

### Implementation notes

- These are 150 regular prompts, equally divided between scenarios and introspective questions. Preserve all existing guided scenario questions.
- Preserve the ability to skip, refresh, or answer hypothetically.
- Feedback should engage with the user's actual answer, offer practical communication ideas when relevant, and encourage connection without implying that the user is responsible for other people's choices.
- Never infer hidden motives, diagnose people, or pressure users to maintain relationships. Encourage appropriate real-world support when needed.
- Do not assign new production prompt IDs or rewrite historical question snapshots.
- Do not deploy until owner approval.

---

## Halo — Explore question bank

**Approved wording | 150 questions | Ages 13+**

Explore helps users understand what matters to them, recognize the influence of expectations and comparison, navigate choices, and develop a more self-directed sense of identity. It invites reflection without diagnosing users or requiring them to disclose sensitive experiences.

Each level contains 15 realistic scenarios and 15 introspective questions. The progression increases the complexity of decisions and reflections, not pressure to share private information. Users may skip any question or answer hypothetically. These are standalone regular prompts; the existing guided scenarios remain unchanged.

Reference numbers are for review only. Map approved wording onto existing prompt IDs and preserve historical question snapshots.

### Level 1 — Noticing what matters to you

#### Real-life scenarios
001 | You have an unexpected afternoon free from schoolwork and activities. How would you decide what to do with it?
002 | A friend asks you to try a hobby you've never considered. What would help you decide whether you're interested?
003 | You have a chance to join one of two activities at the same time, one familiar and one completely new. How would you choose between them?
004 | Someone asks what has been your favorite part of this week. How would you figure out which moment genuinely stands out?
005 | You try an activity you expected to enjoy, but it doesn't turn out that way. What could you learn about your preferences?
006 | You can choose the topic of a project at school, work, or in your free time. How would you identify one you're genuinely curious about rather than simply picking the easiest option?
007 | You have a busy weekend ahead but can keep one hour entirely to yourself. What would you choose to do with it, and why?
008 | Your friend loves an experience that you find uninteresting. What might that difference teach you about what you enjoy?
009 | Someone asks what you would like to learn purely for your own interest, without worrying about grades, qualifications, or career benefits. What would you choose?
010 | You're deciding how to spend a small amount of your own money. What would make the purchase feel worthwhile to you?
011 | You visit a place you didn't expect to like and find yourself wanting to return. What changed your initial impression?
012 | Someone asks what motivates you to improve at something. How would you reflect on what actually keeps you interested?
013 | You notice that one part of your day consistently leaves you feeling refreshed. How might you make more room for it?
014 | Your plans for an afternoon fall through. What are some ways you could make the time meaningful to yourself?
015 | You finish a project and are pleased with something other people barely notice. What makes that detail important to you?

#### Introspective questions
016 | What do you naturally gravitate toward when nobody is telling you what to do?
017 | What is a small thing you have recently discovered that you enjoy?
018 | What kind of environment helps you concentrate on something you find interesting?
019 | How do you recognize when you're genuinely curious about a topic?
020 | What makes a day feel satisfying to you, even if you didn't achieve anything particularly impressive?
021 | What is a habit that has become part of your life because you genuinely like it?
022 | Think of something you enjoyed as a child. What part of that interest still appeals to you?
023 | What do you notice about yourself when you are learning something you have chosen to learn?
024 | What makes an activity worth your time, even when you aren't particularly good at it?
025 | What kind of experiences do you tend to remember long after they happen?
026 | How do your interests change when you're around different people?
027 | What is a small decision you made recently that reflected what you actually wanted?
028 | What is something you often put off despite wanting to do it?
029 | When do you feel that you have enough time to notice the things you care about?
030 | What is one thing you would like to make a little more space for in your everyday life?

### Level 2 — Identity, interests, and personal values

#### Real-life scenarios
031 | Someone asks you to describe yourself without mentioning where you study or work, your grades, job title, or achievements. What would you tell them?
032 | A friend assumes you'll enjoy an activity just because the rest of your group does. What helps you determine whether it fits you?
033 | A relative asks what you want to be when you grow up, but you are interested in several different things. How would you describe your interests without needing to choose one path?
034 | You join an activity because other people recommend it, but it doesn't feel meaningful to you. How would you decide whether to continue?
035 | Someone compliments you for a quality you don't often recognize in yourself. What might you consider about the way you see yourself?
036 | You are choosing a topic for an independent project. What would make the work feel connected to your values?
037 | A person says you seem different around particular friends. What might you reflect on about how you express yourself in different settings?
038 | You discover an interest that nobody in your usual group shares. How would you decide whether to pursue it?
039 | A friend asks what you would like people to remember about spending time with you. What qualities would matter to you?
040 | You disagree with a view you previously accepted without thinking much about it. How would you explore what you believe now?
041 | A volunteering opportunity comes up, and several causes are competing for your attention. How would you choose where to contribute?
042 | You realize two things you care about are competing for your time. How might your values help you make a choice?
043 | Someone asks about a tradition or experience that has shaped your identity. What part would you feel comfortable sharing?
044 | You have the chance to pursue something you love, but it won't earn an award or formal recognition. How would you decide whether it is still worthwhile?
045 | A friend asks what separates the person you are now from the person you were a few years ago. What changes would you reflect on?

#### Introspective questions
046 | What are three qualities you value in yourself that do not depend on accomplishment?
047 | What is a belief you hold because of your own experiences rather than simply because someone taught it to you?
048 | How can you tell the difference between having an interest and feeling obligated to maintain one?
049 | What is an aspect of yourself you enjoy exploring but don't feel a need to define yet?
050 | What makes something feel meaningful to you, even when other people don't understand its appeal?
051 | When do you feel most comfortable being yourself?
052 | What is a part of your identity that has changed as you've grown?
053 | How do you decide which parts of other people's advice fit your own values?
054 | What is the difference between being inspired by someone and trying to become more like them?
055 | What is a value that shows up in the small choices you make?
056 | What kinds of achievements matter to you personally, whether or not other people notice them?
057 | What do you appreciate about your interests that are different from the interests of your friends?
058 | How do you feel about having several different interests rather than one defining passion?
059 | Think of a choice you made that felt like an expression of who you are. What made it feel that way?
060 | What is something about yourself you would like to understand better without feeling pressure to change it?

### Level 3 — Digital well-being, comparison, and self-image

Choose what you feel comfortable sharing. These questions do not ask users to describe their bodies, provide health measurements, or disclose private social media information.

#### Real-life scenarios
061 | You see someone your age sharing an achievement you have been working toward. How might you make room for both their success and your own feelings?
062 | You spend time scrolling through social media and notice that you are comparing your day with everyone else's. What might help you decide whether to keep scrolling or take a break?
063 | An account you follow makes ordinary life seem less exciting by comparison. How could you evaluate whether following that account is useful to you?
064 | You see people online presenting an idealized version of their appearance. What would you want to remind yourself before drawing conclusions about your own worth?
065 | You post something you are proud of, but it receives less attention than you anticipated. How might you reconnect with what made you proud of it in the first place?
066 | A friend shares a highly edited photo and says that everyone should look like it. What assumptions about online images would you question?
067 | Your feed is full of people describing how productive they were before breakfast. How would you decide whether their routines are relevant to your own life?
068 | You notice you're tempted to share a photo of an experience mainly because you think it will impress others. What could you ask yourself before posting?
069 | Friends keep mentioning a trend you aren't interested in. How would you decide whether joining it would actually be enjoyable for you?
070 | You have a chance to spend a weekend away from your usual online routine. What would you want to notice about how you spend your time?
071 | Several people online are promoting conflicting ideas about what success looks like. How would you determine which messages, if any, reflect your own values?
072 | You watch someone share a beautiful moment and notice that your first thought is that your life should look similar. What could help you appreciate what you have without dismissing that feeling?
073 | A creator you admire begins promoting products or lifestyles you cannot relate to. How could you decide whether to continue engaging with their content?
074 | You feel a strong urge to check your phone while doing something you normally enjoy. What could help you understand what you are looking for in that moment?
075 | A friend says they want to spend less time comparing themselves to people online. What realistic ideas could you explore together without judging their current habits?

#### Introspective questions
076 | How does your definition of success change after spending time on social media?
077 | What kinds of online content inspire you, and what kinds tend to make you feel pressure?
078 | When do you notice yourself comparing your progress to someone else's?
079 | What is something you value about yourself that cannot be measured by likes, comments, or views?
080 | How do you distinguish motivation that comes from admiration from pressure that comes from comparison?
081 | What do you wish social media showed more honestly about everyday life?
082 | What is the difference between enjoying recognition and depending on recognition to feel good about something you've done?
083 | Which online spaces make you feel more curious, connected, or informed, and why?
084 | When you compare yourself to someone, what parts of their life might you not be seeing?
085 | How do you want the time you spend online to fit into the rest of your life?
086 | What helps you feel present during an experience without thinking about how it might look to someone else?
087 | What would make you feel more comfortable with your individuality, even when a particular image or lifestyle is popular?
088 | How do you decide whether a trend is genuinely interesting to you or simply difficult to ignore?
089 | What is something meaningful you can do offline that doesn't need an audience?
090 | If you could choose one intentional change to your online habits, what would you experiment with and why?

### Level 4 — Navigating uncertainty, decisions, and change

#### Real-life scenarios
091 | You must choose between two opportunities you are genuinely excited about. How would you figure out which one best fits what matters to you right now?
092 | A goal you have worked toward no longer feels as meaningful as it once did. What could help you decide whether to keep pursuing it, change it, or let it go?
093 | You receive a disappointing result after putting effort into a project. How might you reflect on what you learned without treating the result as a judgment of your worth?
094 | A familiar routine is changing, and you are unsure what the new routine will be like. What could help you prepare for the parts you can control?
095 | You feel pulled between a plan that is comfortable and one that involves learning something unfamiliar. How would you weigh the benefits of each?
096 | People you admire seem to have clear plans for their futures, while you are still deciding. What could help you explore possibilities without rushing?
097 | You've agreed to try a new activity and feel uncertain whether you'll enjoy it. How might you approach the first experience with curiosity rather than a demand for immediate success?
098 | You realize you have set a goal partly because other people expected you to achieve it. What questions could help you understand whether it is also something you want?
099 | An unexpected setback means you have to change a plan you were excited about. How might you decide what is still possible?
100 | A friend asks how to choose between two options, neither of which is clearly better. What would you suggest they consider?
101 | You have several commitments you care about, but you cannot give each the same amount of time. How would you choose where to focus this month?
102 | You are offered feedback that challenges the way you see your own abilities. How could you consider the helpful parts without letting one opinion define you?
103 | You try something new and discover you are not especially good at it yet. How could you decide whether it is something you want to keep learning?
104 | A choice you made hasn't turned out as you hoped. How could you reflect on it and decide which adjustments might be useful?
105 | You're considering changing something important about your future plans. What would you want to understand about your reasons before making a decision?

#### Introspective questions
106 | How do you tell the difference between a challenge you want to work through and a goal you no longer want?
107 | What kinds of uncertainty are easier for you to accept, and what helps?
108 | What does progress look like when the outcome you hoped for is still far away?
109 | What is an expectation you place on yourself that you might benefit from reconsidering?
110 | When have you learned something about yourself because a plan did not work out?
111 | What would help you make a decision without trying to predict every possible outcome?
112 | How do you distinguish a temporary difficult moment from a reason to change direction?
113 | What is a helpful way for you to respond to a mistake that you cannot undo?
114 | What is the difference between being responsible for your choices and blaming yourself for circumstances outside your control?
115 | How do you decide which advice about your future deserves the most attention?
116 | What makes it easier for you to begin something before you feel completely ready?
117 | What have you learned about what you need when life becomes especially busy?
118 | How can you give yourself permission to change your mind while still taking your commitments seriously?
119 | What makes a decision feel aligned with your values even when it isn't the easiest option?
120 | What is one uncertainty you could approach through a small experience or experiment rather than trying to answer it all at once?

### Level 5 — Purpose, growth, and shaping your future

#### Real-life scenarios
121 | You are deciding between an impressive achievement that others would recognize and a quieter project that you think would make a meaningful contribution. How would you weigh them?
122 | Imagine you are creating a personal definition of success that you could revisit over the next few years. What would you include, and what might you intentionally leave out?
123 | Someone asks how your interests could contribute to an issue you care about in the future. What connections would you explore?
124 | You discover that an ambitious long-term goal requires sacrifices in areas of life that matter to you. What would help you decide whether the trade-off is worthwhile?
125 | You are invited to design an independent learning project with no assigned outcome. What question or problem would you explore, and what would you hope to learn?
126 | You notice that an activity you genuinely love is becoming a source of pressure because you feel a need to excel at it. What might help you preserve its meaning?
127 | A mentor asks what kind of person you hope to become rather than what job you want. How would you answer?
128 | An opportunity leads you to discover an issue you hadn't previously considered important. How might you decide whether it is something you want to keep learning about?
129 | Imagine you are able to spend a year learning about an area of life you find meaningful. What would you explore, and why?
130 | You're asked to reflect on a moment that challenged a belief you had about yourself or the world. What did you learn about being open to change?
131 | A future plan looks good on paper but doesn't leave much space for relationships, interests, or rest. How might you rethink the plan around the things you value?
132 | You realize that the way you used to describe your identity no longer captures who you are. How might you find language that reflects who you are becoming?
133 | Someone asks what change you would like to make in your community through your own interests or skills. What would you choose, and what could be a starting point?
134 | Imagine meeting your future self several years from now. Rather than asking what they achieved, what would you want to know about how they live?
135 | You have the chance to revisit a goal you once gave up on. How would you decide whether returning to it would be meaningful to the person you are now?

#### Introspective questions
136 | What does living in a way that reflects your values mean to you beyond what you hope to achieve?
137 | How has your understanding of what makes someone successful changed over time?
138 | Which interests or experiences make you feel a sense of purpose without requiring recognition?
139 | What kind of person do you hope the pursuit of your goals helps you become?
140 | What is a belief about your abilities or future that you would like to approach with more openness?
141 | What does having a meaningful life look like to you at this particular stage of your life?
142 | How do you want to design a future that allows room for your interests to change?
143 | What do you hope the experiences you are having now will teach you about what matters to you?
144 | What is something you want to understand about the world that might help you make more thoughtful choices?
145 | How can you measure your own progress without treating someone else's timeline as a standard for yours?
146 | What kind of relationships, experiences, or contributions would make a future achievement feel especially meaningful?
147 | What do you hope remains true about the way you treat yourself, even as your goals become more ambitious?
148 | What is an area where you would like to replace pressure to have the right answers with a willingness to keep learning?
149 | How might your understanding of your own values help you contribute to a community you care about?
150 | If you could make one intentional choice now that would help you become more like the person you want to be, what would it be and why?

### Implementation notes

- These are 150 regular prompts; preserve the existing 50 guided scenarios and their existing question sequences.
- Use age-appropriate, nonjudgmental feedback. Support self-discovery, realistic experiments, and independent choices. Do not prescribe a correct identity, opinion, emotional response, or life path.
- Digital well-being questions should not prompt appearance ratings, weight or body measurements, or advice that encourages restrictive eating. Respect privacy and avoid asking for handles, identifying details, or media from other people.
- Keep all existing eligibility, privacy, youth-safety, skip, and refresh controls. Users may respond hypothetically.
- Do not assign new production IDs or rewrite historical question snapshots.
- Do not deploy before owner approval.
