import { createContext, useContext } from 'react';

/*
 * Tiny navigation: a stack of routes per tab, plus app-wide editor sheets.
 * route = { name: 'category', id } etc. Kept in App.js; screens use useNav().
 *
 * nav.push(route) / nav.back()
 * nav.editExpense(expense | null, defaultCategoryId)
 * nav.editNote(note | null, defaultType, defaultCategoryId)
 * nav.editCategory(category | null, parentId)
 */
export const NavContext = createContext(null);
export const useNav = () => useContext(NavContext);
