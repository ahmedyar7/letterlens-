import { BrowserRouter, Route, Routes } from "react-router-dom";
import DevLab from "@/pages/DevLab";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<DevLab />} />
      </Routes>
    </BrowserRouter>
  );
}
