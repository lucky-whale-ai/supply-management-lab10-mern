import { configureStore, createSlice } from "@reduxjs/toolkit";

const app = createSlice({
  name: "app",
  initialState: { user: null },
  reducers: {
    setUser(state, action) {
      state.user = action.payload;
    },
  },
});

export const { setUser } = app.actions;
export const store = configureStore({ reducer: { app: app.reducer } });
