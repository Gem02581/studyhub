import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { AppProvider } from "./context/AppContext";
import { Toaster } from "./components/ui/toaster";
import MainApp from "./pages/MainApp";

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppProvider>
          <Toaster />
          <MainApp />
        </AppProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;