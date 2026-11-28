import { IdbProgressStore, type ProgressStore } from '@krazy/storage';

export const store: ProgressStore = new IdbProgressStore();
