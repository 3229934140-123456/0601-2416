import { configureStore, createSlice, PayloadAction } from '@reduxjs/toolkit'
import type { Alert, Room, Booking, BanquetBooking, FitnessFacility, RestaurantOrder, Employee, MaintenanceWorkOrder, DailyStatistics } from '@/types'

interface AppState {
  currentUser: Employee | null
  alerts: Alert[]
  refreshTrigger: number
  activeModule: string
}

const initialState: AppState = {
  currentUser: null,
  alerts: [],
  refreshTrigger: 0,
  activeModule: 'dashboard'
}

const appSlice = createSlice({
  name: 'app',
  initialState,
  reducers: {
    setCurrentUser: (state, action: PayloadAction<Employee | null>) => {
      state.currentUser = action.payload
    },
    setAlerts: (state, action: PayloadAction<Alert[]>) => {
      state.alerts = action.payload
    },
    addAlert: (state, action: PayloadAction<Alert>) => {
      state.alerts.unshift(action.payload)
    },
    markAlertRead: (state, action: PayloadAction<string>) => {
      const alert = state.alerts.find(a => a.id === action.payload)
      if (alert) alert.isRead = true
    },
    markAllAlertsRead: (state) => {
      state.alerts.forEach(a => a.isRead = true)
    },
    triggerRefresh: (state) => {
      state.refreshTrigger += 1
    },
    setActiveModule: (state, action: PayloadAction<string>) => {
      state.activeModule = action.payload
    }
  }
})

export const {
  setCurrentUser,
  setAlerts,
  addAlert,
  markAlertRead,
  markAllAlertsRead,
  triggerRefresh,
  setActiveModule
} = appSlice.actions

export const store = configureStore({
  reducer: {
    app: appSlice.reducer
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware({
    serializableCheck: false
  })
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
