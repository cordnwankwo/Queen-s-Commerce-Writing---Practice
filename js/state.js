// The one shared, mutable app state. Every module reads S.store.
export const S = { store: null, canSave: true, view: 'home' };
