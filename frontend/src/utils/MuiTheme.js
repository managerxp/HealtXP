import { createTheme } from "@mui/material/styles";

export const myTheme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: "#111111",
      contrastText: "#FFFFFF",
    },
    secondary: {
      main: "#A39AF5",
      contrastText: "#161616",
    },
    success: {
      main: "#16A34A",
      light: "#A6E89B",
    },
    background: {
      default: "#F1F1F1",
      paper: "#FFFFFF",
    },
    text: {
      primary: "#161616",
      secondary: "#969696",
    },
    divider: "#E5E5E5",
  },
  shape: {
    borderRadius: 14,
  },
  typography: {
    fontFamily: '"Plus Jakarta Sans", Inter, system-ui, sans-serif',
    button: {
      fontWeight: 600,
      textTransform: "none",
    },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 999,
          boxShadow: "none",
          textTransform: "none",
          fontWeight: 600,
        },
        containedPrimary: {
          backgroundColor: "#111111",
          color: "#FFFFFF",
          "&:hover": {
            backgroundColor: "#262629",
            boxShadow: "none",
          },
        },
        outlined: {
          borderColor: "#E5E5E5",
          color: "#161616",
          backgroundColor: "#FFFFFF",
          "&:hover": {
            backgroundColor: "#F7F7F9",
            borderColor: "#D4D4DA",
          },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          backgroundColor: "#FFFFFF",
        },
        notchedOutline: {
          borderColor: "#E5E5E5",
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
          boxShadow: "0 2px 10px rgba(13, 11, 22, 0.035)",
          border: "1px solid #EFEFEF",
        },
        rounded: {
          borderRadius: 24,
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 999,
          fontWeight: 600,
        },
      },
    },
  },
});
