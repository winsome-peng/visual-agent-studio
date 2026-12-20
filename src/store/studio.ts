import { create } from 'zustand';
import { DEFAULT_COMPONENT_CODE } from '../constants/default-component';
import type { SourceSelection } from '../preview/source-selection';

export interface VersionSnapshot {
  version: number;
  code: string;
  label: string;
  createdAt: number;
}

interface StudioState {
  code: string;
  history: VersionSnapshot[];
  selection: SourceSelection | null;
  setCode: (code: string) => void;
  setSelection: (selection: SourceSelection | null) => void;
  saveVersion: (label?: string) => void;
}

export const useStudioStore = create<StudioState>((set) => ({
  code: DEFAULT_COMPONENT_CODE,
  history: [
    {
      version: 1,
      code: DEFAULT_COMPONENT_CODE,
      label: '初始模板',
      createdAt: Date.now()
    }
  ],

  selection: null,

  // 编辑器输入只更新当前代码；版本快照由后续保存、AI patch 和回滚流程使用。
  setCode: (code) => set({ code }),
  setSelection: (selection) => set({ selection }),

  saveVersion: (label = '手动保存') =>
    set((state) => {
      const previous = state.history[state.history.length - 1];
      if (previous?.code === state.code) return state;

      return {
        history: [
          ...state.history,
          {
            version: (previous?.version ?? 0) + 1,
            code: state.code,
            label,
            createdAt: Date.now()
          }
        ]
      };
    })
}));
