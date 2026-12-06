import { useContext } from 'react';
import ShellDataContext from '../context/ShellDataContext';

/*
 * Read the resources AppShell already fetched instead of issuing a second copy of the
 * same query. Every caller is rendered inside AppShell by the layout route in App.jsx,
 * so a null context means the layout was dropped or the hook was used outside it —
 * throwing says that outright rather than failing later with "cannot read properties
 * of undefined".
 */
export const useShellData = () => {
    const value = useContext(ShellDataContext);

    if (!value) {
        throw new Error('useShellData must be used inside AppShell');
    }

    return value;
};
