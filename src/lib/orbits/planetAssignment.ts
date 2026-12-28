import type { Planet } from "@/lib/prompts";

/**
 * Home planet for each guided scenario.
 * Assigned from the scenario's primary psychological objective, not its old region.
 * Question text, keys, and per-question planet tags stay unchanged.
 */
export const SCENARIO_HOME_PLANET: Record<string, Planet> = {
  // Express: self-expression, storytelling, communicating thoughts clearly
  speaking_up_i_need_to_say_this: "express",
  putting_yourself_out_there_i_have_an_idea: "express",
  putting_yourself_out_there_this_matters_to_me: "express",
  putting_yourself_out_there_big_opportunity: "express",
  putting_yourself_out_there_tell_my_story: "express",
  putting_yourself_out_there_showing_something_i_made: "express",
  putting_yourself_out_there_speaking_in_front_of_people: "express",

  // Stand: assertiveness, boundaries, self-advocacy, handling pressure
  speaking_up_draw_the_line: "stand",
  speaking_up_i_need_to_ask: "stand",
  speaking_up_i_disagree: "stand",
  speaking_up_talking_to_a_teacher: "stand",
  speaking_up_saying_no: "stand",
  speaking_up_that_joke_isnt_funny_to_me: "stand",
  speaking_up_i_deserve_credit: "stand",
  speaking_up_i_need_more_time: "stand",
  speaking_up_stop_pressuring_me: "stand",
  putting_yourself_out_there_i_want_to_lead: "stand",
  digital_when_a_group_chat_gets_mean: "stand",
  digital_feeling_pressure_to_reply: "stand",

  // Connect: relationships, social confidence, conversations, belonging
  friendships_people_something_feels_off: "connect",
  friendships_people_left_out: "connect",
  friendships_people_i_need_to_fix_this: "connect",
  friendships_people_we_keep_having_the_same_fight: "connect",
  friendships_people_growing_apart: "connect",
  friendships_people_the_third_wheel: "connect",
  friendships_people_they_hurt_me_but_i_still_care: "connect",
  friendships_people_new_friend_now_what: "connect",
  friendships_people_friend_group_drama: "connect",
  putting_yourself_out_there_new_room: "connect",
  putting_yourself_out_there_talking_to_someone_new: "connect",
  digital_being_left_out_online: "connect",
  digital_fear_of_missing_out: "connect",

  // Explore: self-discovery, identity, values, decision-making, personal growth
  friendships_people_i_dont_feel_like_myself_around_them: "explore",
  figuring_things_out_i_dont_know_what_i_want: "explore",
  figuring_things_out_everyone_else_seems_ahead: "explore",
  figuring_things_out_something_is_changing: "explore",
  figuring_things_out_what_do_i_actually_care_about: "explore",
  figuring_things_out_who_am_i_around_different_people: "explore",
  figuring_things_out_i_changed_my_mind: "explore",
  figuring_things_out_big_decision: "explore",
  figuring_things_out_am_i_doing_this_for_me: "explore",
  figuring_things_out_i_feel_stuck: "explore",
  figuring_things_out_what_kind_of_person_do_i_want_to_be: "explore",
  putting_yourself_out_there_take_the_chance: "explore",
  digital_comparing_myself_to_others: "explore",
  digital_beyond_the_likes: "explore",
  digital_everyone_else_looks_happier: "explore",
  digital_pressure_to_look_perfect: "explore",
  digital_being_myself_online: "explore",
  digital_taking_a_break_from_the_feed: "explore",
};

export function getScenarioHomePlanet(orbitKey: string): Planet {
  const planet = SCENARIO_HOME_PLANET[orbitKey];
  if (!planet) {
    throw new Error(`No home planet assigned for scenario: ${orbitKey}`);
  }
  return planet;
}

export function scenarioPlanetHref(orbitKey: string): `/${Planet}` {
  return `/${getScenarioHomePlanet(orbitKey)}`;
}

export function scenarioPracticeHref(orbitKey: string): string {
  return `/orbits/${orbitKey}`;
}
