import type { AnyGameModule, GameCategory, GameId } from './types';

export class GameRegistry {
  private readonly games = new Map<GameId, AnyGameModule>();

  register(game: AnyGameModule): this {
    if (this.games.has(game.meta.id)) {
      throw new Error(`Game "${game.meta.id}" is already registered`);
    }
    this.games.set(game.meta.id, game);
    return this;
  }

  get(id: GameId): AnyGameModule {
    const game = this.games.get(id);
    if (!game) throw new Error(`Unknown game "${id}"`);
    return game;
  }

  has(id: GameId): boolean {
    return this.games.has(id);
  }

  list(): AnyGameModule[] {
    return [...this.games.values()];
  }

  byCategory(category: GameCategory): AnyGameModule[] {
    return this.list().filter((g) => g.meta.category === category);
  }
}
