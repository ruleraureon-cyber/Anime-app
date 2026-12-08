import charactersJson from '@content/characters.json';
import exercisesJson from '@content/exercises.json';
import hairstylesJson from '@content/hairstyles.json';
import stylesJson from '@content/styles.json';
import mindsetJson from '@content/mindset.json';
import habitsJson from '@content/habits.json';
import careJson from '@content/care.json';
import mealsJson from '@content/meals.json';
import achievementsJson from '@content/achievements.json';
import faqJson from '@content/faq.json';
import routesJson from '@content/routes.json';
import type { Achievement, AppRoute, Character, Exercise, FaqEntry, Habit, Hairstyle, Meal, Practice, Style } from './types';

export const CHARACTERS = charactersJson as unknown as Character[];
export const EXERCISES = exercisesJson as unknown as Exercise[];
export const HAIRSTYLES = hairstylesJson as unknown as Hairstyle[];
export const STYLES = stylesJson as unknown as Style[];
export const PRACTICES = mindsetJson as unknown as Practice[];
export const HABITS = habitsJson as unknown as Habit[];
export const CARE = careJson as unknown as {
  am: { step: string; detail: string }[];
  pm: { step: string; detail: string }[];
  byType: Record<string, string>;
  grooming: string[];
  posture: string[];
  disclaimer: string;
};
export const MEALS = mealsJson as unknown as Meal[];
export const ACHIEVEMENTS = achievementsJson as unknown as Achievement[];
export const FAQ = faqJson as unknown as FaqEntry[];
export const APP_ROUTES = routesJson as unknown as AppRoute[];

const byId = <T extends { id: string }>(list: T[]) => new Map(list.map((x) => [x.id, x]));
const exerciseMap = byId(EXERCISES);
const hairMap = byId(HAIRSTYLES);
const styleMap = byId(STYLES);
const practiceMap = byId(PRACTICES);
const habitMap = byId(HABITS);
const mealMap = byId(MEALS);

export const getExercise = (id: string) => exerciseMap.get(id);
export const getHairstyle = (id: string) => hairMap.get(id);
export const getStyle = (id: string) => styleMap.get(id);
export const getPractice = (id: string) => practiceMap.get(id);
export const getHabit = (id: string) => habitMap.get(id);
export const getMeal = (id: string) => mealMap.get(id);

/** Looks up a character from the built-in library or the user's custom inspirations. */
export function findCharacter(id: string, custom: Character[] = []): Character | undefined {
  return CHARACTERS.find((c) => c.id === id) ?? custom.find((c) => c.id === id);
}

export const isAllowedRoute = (route: string) => APP_ROUTES.some((r) => r.route === route);
export const routeLabel = (route: string) => APP_ROUTES.find((r) => r.route === route)?.label ?? 'Open';
