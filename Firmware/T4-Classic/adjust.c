/*
 * SPDX-License-Identifier: EUPL-1.2
 * Modified by Ruslan Sayfutdinov, 2026-12-25
 */

/* ************************************************************************
 *
 *   self-adjustment functions
 *
 *   (c) 2012-2026 by Markus Reschke
 *   based on code from Markus Frejek and Karl-Heinz Kübbeler
 *
 * ************************************************************************ */


/*
 *  local constants
 */

/* source management */
#define ADJUST_C


/*
 *  include header files
 */

/* local includes */
#include "config.h"           /* global configuration */
#include "common.h"           /* common header file */
#include "variables.h"        /* global variables */
#include "functions.h"        /* external functions */
#include "colors.h"           /* color definitions */



/* ************************************************************************
 *   storage of adjustment values in EEPROM
 * ************************************************************************ */


#if defined (CAP_MULTIOFFSET) || defined (R_MULTIOFFSET)

/*
 *  determine index number for a probe-pair specific offset stored in an array
 *  - offset array format:
 *    Offset[3] = {Offset_12, Offset_13, Offset_23}
 *
 *  requires:
 *  - Probe1: ID of first probe (0-2)
 *  - Probe2: ID of second probe (0-2)
 *
 *  returns:
 *  - array index number for probe-pair specific offset (0-2)
 */

uint8_t GetOffsetIndex(uint8_t Probe1, uint8_t Probe2)
{
  uint8_t           Index;

  /*
   *  - use sum of probe IDs (order doesn't matter):
   *    probes #1 & #2: 0 + 1 = 1  -> index: 0
   *    probes #1 & #3: 0 + 2 = 2  -> index: 1
   *    probes #2 & #3: 1 + 2 = 3  -> index: 2
   *  - index = (sum of probe IDs) - 1
   */

  Index = Probe1 + Probe2;
  Index--;

  return Index;
}

#endif



/*
 *  set default adjustment values
 */

void SetAdjustmentDefaults(void)
{
  /*
   *  set defaults for basic offsets/values
   */

  /* MCU I/O pin's internal resistance */
  NV.RiL = R_MCU_LOW;              /* low side */
  NV.RiH = R_MCU_HIGH;             /* high side */

  /* resistance zero offset (PCB, probe leads) */
  #ifdef R_MULTIOFFSET
    NV.RZero[0] = R_ZERO;
    NV.RZero[1] = R_ZERO;
    NV.RZero[2] = R_ZERO;
  #else
    NV.RZero = R_ZERO;
  #endif

  /* capacitance zero offset (PCB, probe leads) */
  #ifdef CAP_MULTIOFFSET
    NV.CapZero[0] = C_ZERO;
    NV.CapZero[1] = C_ZERO;
    NV.CapZero[2] = C_ZERO;
  #else
    NV.CapZero = C_ZERO;
  #endif

  NV.RefOffset = UREF_OFFSET;           /* offset of internal band-gap reference */
  NV.CompOffset = COMPARATOR_OFFSET;    /* offset of analog comparator */
  NV.Contrast = LCD_CONTRAST;           /* display contrast */

  #ifdef HW_TOUCH
  /* set defaults for touch screen */
  Touch.X_Start = 0;
  Touch.X_Stop = 0;
  Touch.Y_Start = 0;
  Touch.Y_Stop = 0;
  /* this triggers the touch adjustment at startup */
  #endif
}



#ifdef HW_TOUCH

  /*
   *  functions optimized for generic usage
   */


/*
 *  calculate checksum for adjustment values
 *
 *  requires:
 *  - pointer to data structure in RAM
 *  - size of data structure
 *
 *  returns:
 *  - checksum
 */

uint8_t CheckSum(uint8_t *Data, uint8_t Size)
{
  uint8_t      Checksum = 0;            /* checksum / return value */
  uint8_t      n = 0;                   /* counter */

  /* we simply add all bytes, besides the checksum */
  Size--;                     /* last byte is checksum */
  while (n < Size)
  {  
    Checksum += *Data;        /* add byte */
    Data++;                   /* next byte */
    n++;                      /* next byte */
  }

  /* fix for zero (not updated yet) */
  if (Checksum == 0) Checksum++;

  return Checksum;
}



/*
 *  load/save adjustment values from/to EEPROM
 *
 *  requires:
 *  - pointer to data structure in RAM
 *  - pointer to data structure in EEPROM
 *  - size of data structure
 *  - mode: storage mode
 *    STORAGE_SAVE - save
 *    STORAGE_LOAD - load
 *
 *  returns:
 *  - 0 on checksum error for read operation
 *  - 1 on success
 */

uint8_t DataStorage(uint8_t *Data_RAM, uint8_t *Data_EE, uint8_t Size, uint8_t Mode)
{
  uint8_t      Flag = 1;                /* return value */
  uint8_t      Check;                   /* checksum */
  uint8_t      *Help;                   /* pointer to checksum byte */

  /* update checksum */
  Help = Data_RAM;                      /* start pointer */
  Help += Size - 1;                     /* last byte (checksum) */
  *Help = CheckSum(Data_RAM, Size);     /* update checksum */


  /*
   *  read/write EEPROM block-wise to/from data structure in RAM
   */

  if (Mode == STORAGE_SAVE)             /* write */
  {
    /* write data block from RAM to EEPROM */
    eeprom_write_block(Data_RAM, Data_EE, Size);
  }
  else                                  /* read */
  {
    /* read data block from EEPROM to RAM */
    eeprom_read_block(Data_RAM, Data_EE, Size);
  }


  /*
   *  check checksum on read
   */

  if (Mode != STORAGE_SAVE)        /* read mode */
  {
    Check = CheckSum(Data_RAM, Size);   /* checksum of data in RAM */

    /* data structure's last byte is checksum */
    Data_RAM += Size - 1;              /* point to last byte */
    /* todo: couldn't we simply use Help? */
    if (*Data_RAM != 0)                /* EEPROM updated */
    {
      if (*Data_RAM != Check)          /* checksum mismatch */
      {
        /* tell user */
        LCD_Clear();
        #ifdef UI_CENTER_ALIGN
          Display_CenterLine(2);                  /* center block: 2 lines */
          Display_EEString_Center(Checksum_str);  /* display: Checksum */
          Display_NL_EEString_Center(Error_str);  /* display: error! */
        #else
          Display_EEString(Checksum_str);         /* display: Checksum */
          Display_NL_EEString(Error_str);         /* display: error! */
        #endif

        Flag = 0;                                 /* signal checksum problem */
      }
    }
  }

  return Flag;
}



/*
 *  manage storage of adjustment offsets and values
 *
 *  requires:
 *  - mode: load/save
 *    STORAGE_LOAD  load data from EEPROM to RAM
 *    STORAGE_SAVE  save data from RAM to EEPROM
 *  - ID: profile ID (1 or 2) for basic adjustment values
 *
 *  returns:
 *  - 0 if the values aren't valid
 *    The error is displayed and the defaults are set.
 *  - 1 on success
 */

uint8_t ManageAdjustmentStorage(uint8_t Mode, uint8_t ID)
{
  uint8_t      n;                            /* temp. value */
  uint8_t      Flag = 1;                     /* control flag */
  uint8_t      *Data_EE;                     /* pointer to EEPROM */

  /*
   *  basic adjustment offsets/values
   *  - two sets available
   */

  /* determine EEPROM address */
  if (ID == 2)                     /* profile #2 */
  {
    Data_EE = (uint8_t *)&NV_Adjust_2;
  }
  #ifdef UI_THREE_PROFILES
  else if (ID == 3)                /* profile #3 */
  {
    Data_EE = (uint8_t *)&NV_Adjust_3;
  }
  #endif
  else                             /* profile #1 */
  {
    Data_EE = (uint8_t *)&NV_Adjust_1;
  }

  /* write/read EEPROM */
  n = DataStorage((uint8_t *)&NV, Data_EE, sizeof(Adjust_Type), Mode);
  if (n == 0) Flag = 0;       /* checksum error */


  /*
   *  touch screen offsets
   */

  /* write/read EEPROM */
  n = DataStorage((uint8_t *)&Touch, (uint8_t *)&NV_Touch, sizeof(Touch_Type), Mode);
  if (n == 0) Flag = 0;       /* checksum error */


  if ((Mode == STORAGE_LOAD) && (Flag == 0))      /* checksum error */
  {
    SetAdjustmentDefaults();       /* set defaults */
  }

  return Flag;
}


  /*
   *  end of functions optimized for generic usage
   */

#else

  /*
   *  functions optimized for basic adjustment offsets and values
   */


/*
 *  calculate checksum for adjustment values
 */

uint8_t CheckSum(void)
{
  uint8_t      Checksum = 0;            /* checksum / return value */
  uint8_t      n;                       /* counter */
  uint8_t      *Data = (uint8_t *)&NV;  /* pointer to RAM */

  /* we simply add all bytes, besides the checksum */
  for (n = 0; n < (sizeof(Adjust_Type) - 1); n++)
  {  
    Checksum += *Data;        /* add byte */
    Data++;                   /* next byte */
  }

  /* fix for zero (not updated yet) */
  if (Checksum == 0) Checksum++;

  return Checksum;
}



/*
 *  check adjustment values loaded from EEPROM
 *  - The profiles have another size and address when R_MULTIOFFSET or
 *    CAP_MULTIOFFSET is changed. The checksum alone doesn't catch that.
 *
 *  returns:
 *  - 0 if not valid
 *  - 1 if valid
 */

static uint8_t ValidAdjustment(void)
{
  Adjust_Type       Loaded;             /* loaded values */
  #if defined (R_MULTIOFFSET) || defined (CAP_MULTIOFFSET)
  uint8_t           n;                  /* counter */
  #endif

  if (NV.CheckSum == 0)            /* not updated yet */
  {
    /* must be the defaults */
    Loaded = NV;
    SetAdjustmentDefaults();
    return (memcmp(&Loaded, &NV, sizeof(Adjust_Type)) == 0);
  }

  if (NV.CheckSum != CheckSum()) return 0;

  /* same limits as for self-adjustment */
  if ((NV.RiL >= 250) || (NV.RiH >= 280) || (NV.Contrast > 63)) return 0;

  #ifdef R_MULTIOFFSET
  for (n = 0; n < 3; n++) if (NV.RZero[n] >= 150) return 0;
  #else
  if (NV.RZero >= 150) return 0;
  #endif

  #ifdef CAP_MULTIOFFSET
  for (n = 0; n < 3; n++) if (NV.CapZero[n] > 100) return 0;
  #else
  if (NV.CapZero > 100) return 0;
  #endif

  return 1;
}



/*
 *  manage storage of adjustment offsets and values
 *  - save/load values to/from EEPROM
 *
 *  requires:
 *  - mode: load/save
 *    STORAGE_LOAD  load data from EEPROM to RAM
 *    STORAGE_SAVE  save data from RAM to EEPROM
 *  - ID: profile ID (1 or 2)
 *
 *  returns:
 *  - 0 if the values aren't valid
 *    The error is displayed and the defaults are set.
 *  - 1 on success
 */

uint8_t ManageAdjustmentStorage(uint8_t Mode, uint8_t ID)
{
  uint8_t      *Addr_RAM = (uint8_t *)&NV;   /* pointer to RAM */
  uint8_t      *Addr_EE;                     /* pointer to EEPROM */

  NV.CheckSum = CheckSum();        /* update checksum */

  /* determine EEPROM address */
  if (ID == 2)                     /* profile #2 */
  {
    Addr_EE = (uint8_t *)&NV_Adjust_2;
  }
  #ifdef UI_THREE_PROFILES
  else if (ID == 3)                /* profile #3 */
  {
    Addr_EE = (uint8_t *)&NV_Adjust_3;
  }
  #endif
  else                             /* profile #1 */
  {
    Addr_EE = (uint8_t *)&NV_Adjust_1;
  }


  /*
   *  read/write EEPROM block-wise to/from data structure 
   */

  if (Mode == STORAGE_SAVE)           /* write */
  {
    /* write data block from RAM to EEPROM */
    eeprom_write_block(Addr_RAM, Addr_EE, sizeof(Adjust_Type));
  }
  else                                /* read */
  {
    /* read data block from EEPROM to RAM */
    eeprom_read_block(Addr_RAM, Addr_EE, sizeof(Adjust_Type));
  }


  /*
   *  check checksum on read
   */

  if (Mode != STORAGE_SAVE)        /* read mode */
  {
    if (ValidAdjustment() == 0)    /* wrong checksum or values */
    {
      /* tell user */
      LCD_Clear();
      #ifdef UI_CENTER_ALIGN
        Display_CenterLine(2);                  /* center block: 2 lines */
        Display_EEString_Center(Checksum_str);  /* display: Checksum */
        Display_NL_EEString_Center(Error_str);  /* display: error! */
      #else
        Display_EEString(Checksum_str);      /* display: Checksum */
        Display_NL_EEString(Error_str);      /* display: error! */
      #endif

      SetAdjustmentDefaults();               /* set defaults */

      return 0;                              /* signal problem */
    }
  }

  return 1;
}


  /*
   *  end of functions optimized for basic adjustment offsets and values
   */

#endif



/* ************************************************************************
 *   self adjustment
 * ************************************************************************ */


/*
 *  show basic adjustment values and offsets
 */

void ShowAdjustmentValues(void)
{
  UI.LineMode = LINE_KEY;     /* next-line mode: wait for key/timeout */

  /* display RiL and RiH (values are in 0.1 Ohms) */
  LCD_Clear();
  Display_EEString_Space(RiLow_str);              /* display: Ri- */
  Display_Value(NV.RiL, -1, LCD_CHAR_OMEGA);
  Display_NL_EEString_Space(RiHigh_str);          /* display: Ri+ */
  Display_Value(NV.RiH, -1, LCD_CHAR_OMEGA);

  /* display C-Zero (values are in pF) */
  Display_NL_EEString_Space(CapOffset_str);       /* display: C0 */
  #ifdef CAP_MULTIOFFSET
  /* show the first two values without unit (assuming pF) */
  Display_Value2(NV.CapZero[0]);             /* display C0 offset for probes 1-2 */
  Display_Space();                           /* display space */
  Display_Value2(NV.CapZero[1]);             /* display C0 offset for probes 1-3 */
  Display_Space();                           /* display space */
  Display_Value(NV.CapZero[2], -12, 'F');    /* display C0 offset for probes 2-3 */
  #else
  Display_Value(NV.CapZero, -12, 'F');       /* display C0 offset */
  #endif

  /* display R-Zero (values are in 0.01 Ohms) */
  Display_NL_EEString_Space(ROffset_str);    /* display: R0 */
  #ifdef R_MULTIOFFSET
  /* show the first two values without unit and split output to 2 lines */
  Display_Value(NV.RZero[0], -2, 0);         /* display R0 offset for probes 1-2 */
  Display_Space();                           /* display space */
  Display_Value(NV.RZero[1], -2, 0);         /* display R0 offset for probes 1-3 */
  Display_NextLine();
  Display_Space();                           /* display space */
  Display_Value(NV.RZero[2], -2, LCD_CHAR_OMEGA); /* display R0 offset for probes 2-3 */
  #else
  Display_Value(NV.RZero, -2, LCD_CHAR_OMEGA);    /* display R0 */
  #endif

  /* display internal bandgap reference (value is in mV) */
  Display_NL_EEString_Space(URef_str);       /* display: Vref */
  Display_Value(Cfg.Bandgap, -3, 'V');       /* display bandgap ref */

  /* display Vcc (value is in mV) */
  Display_NL_EEString_Space(Vcc_str);        /* display: Vcc */
  Display_Value(Cfg.Vcc, -3, 'V');           /* display Vcc */

  #ifdef HW_REF25
  /* show if external voltage reference is used */
  if (Cfg.OP_Mode & OP_EXT_REF)         /* external 2.5V reference used */
  {
    Display_Space();                    /* display space */
    Display_Char('*');                  /* display: * */
  }
  #endif

  /* display offset of analog comparator (value is in mV) */
  Display_NL_EEString_Space(CompOffset_str);      /* display: AComp */
  Display_SignedValue(NV.CompOffset, -3, 'V');    /* display offset */

  WaitKey();                  /* let the user read */
}



/* IDs of the probes of a pair, for 1-2, 1-3 and 2-3 */
#define PAIR_1(n)        ((n) >> 1)
#define PAIR_2(n)        ((n) ? PROBE_3 : PROBE_2)


/* there is no valid value for a probe or probe pair */
#define NO_VALUE         INT16_MIN


#ifdef UI_TEST_PAGEMODE

/*
 *  display the values of all probes or probe pairs in the next line, so that
 *  all five measurements stay on the screen
 *
 *  requires:
 *  - Val: array with the values for probes 1, 2 and 3 or 1-2, 1-3 and 2-3
 *    (NO_VALUE: display "-")
 *  - The other arguments are for the display without page mode.
 */

static void ShowProbeValues(int16_t *Val, uint8_t Pairs, int8_t Exponent, unsigned char Unit)
{
  uint8_t           n;                  /* counter */

  Display_NextLine();

  for (n = 0; n < 3; n++)
  {
    if (n) Display_Space();

    if (Val[n] == NO_VALUE)
    {
      Display_Minus();
    }
    else
    {
      #if defined(UI_PREFIX) && defined(SW_SELFTEST)
      /* we need a 4-digit output for T6 Rh+ */
      Display_SignedFullValue(Val[n], 0, 0);
      #else
      Display_SignedValue(Val[n], 0, 0);
      #endif
    }
  }
}

#else

/*
 *  display the values of all probes or probe pairs in lines 3, 5 and 7
 *  - The last digits are below each other, and so are the units.
 *
 *  requires:
 *  - Val: array with the values for probes 1, 2 and 3 or 1-2, 1-3 and 2-3
 *    (NO_VALUE: display "-")
 *  - Pairs: 0 for single probes, 1 for probe pairs
 *  - exponent (-2 or a multiple of 3) and unit character, see Display_Value()
 */

static void ShowProbeValues(int16_t *Val, uint8_t Pairs, int8_t Exponent, unsigned char Unit)
{
  uint8_t           n;                  /* counter */
  uint8_t           Line;               /* line number */
  uint8_t           Pos;                /* position of the value */
  int16_t           Value;              /* value */

  for (n = 0; n < 3; n++)
  {
    Line = 3 + 2 * n;
    LCD_CharPos(2, Line);

    if (Pairs)
    {
      Display_Char('1' + PAIR_1(n));
      Display_Minus();
      Display_Char('1' + PAIR_2(n));
    }
    else
    {
      Display_Char('1' + n);
    }

    /* The last digit is at position 10. Up to three others, the decimal point
       and the sign are to the left of it, with a space after the label. */
    Value = Val[n];
    Pos = 10;

    if (Value == NO_VALUE)
    {
      LCD_CharPos(Pos, Line);
      Display_Minus();
      continue;
    }

    if (Value < 0)                      /* sign */
    {
      Value = -Value;
      Pos--;
    }

    if (Exponent == -2)                 /* at least 0.00 */
    {
      Pos--;
      if (Value < 100) Value = 100;
    }

    while ((Value >= 10) && (Pos > 6))  /* other digits */
    {
      Value /= 10;
      Pos--;
    }

    LCD_CharPos(Pos, Line);
    Display_SignedValue(Val[n], Exponent, Unit);
  }
}

#endif



/*
 *  check if a capacitance measurement is valid for the zero offset
 *  - Both probe IDs are the same if the measurement was skipped or failed.
 *  - The final discharge can fail after the probe IDs were set.
 *
 *  requires:
 *  - pointer to cap data structure
 *
 *  returns:
 *  - 0 if not valid
 *  - 1 if valid
 */

static uint8_t ValidCapZero(Capacitor_Type *Cap)
{
  if (Check.Found == COMP_ERROR) return 0;
  if (Cap->A == Cap->B) return 0;

  /* limit offset to 100pF */
  return ((Cap->Scale == -12) && (Cap->Raw <= 100UL));
}



/*
 *  self adjustment
 *
 *  returns:
 *  - 0 on error
 *  - 1 on success
 */

uint8_t SelfAdjustment(void)
{
  Adjust_Type       Previous = NV;      /* previous offsets and values */
  uint8_t           Flag = 0;           /* return value & loop couner */
  uint8_t           Step;               /* step counter */
  uint8_t           DisplayFlag;        /* display flag */
  uint8_t           n;                  /* probe counter */
  int16_t           Val[3];             /* voltages/values */
  uint8_t           CapCounter = 0;     /* number of C_Zero measurements */

  #ifdef CAP_MULTIOFFSET
  uint16_t          CapSum[3] = {0, 0, 0};     /* sums of C_Zero values for probes 12, 13 and 23 */
  #else
  uint16_t          CapSum = 0;         /* sum of C_Zero values */
  #endif

  uint8_t           RCounter = 0;       /* number of R_Zero measurements */

  #ifdef R_MULTIOFFSET
  uint16_t          RSum[3] = {0, 0, 0};     /* sums of R_Zero values for probes 12, 13 and 23 */
  #else
  uint16_t          RSum = 0;           /* sum of R_Zero values */
  #endif

  uint8_t           RiL_Counter = 0;    /* number of U_RiL measurements */
  uint16_t          U_RiL = 0;          /* sum of U_RiL values */
  uint8_t           RiH_Counter = 0;    /* number of U_RiH measurements */
  uint16_t          U_RiH = 0;          /* sum of U_RiL values */
  uint16_t          U_Rl;               /* voltage across Rl */
  int8_t            Exponent;           /* exponent for display */
  unsigned char     Unit;               /* unit for display */
  uint32_t          Val0;               /* temp. value */

  #ifdef HW_ADJUST_CAP
  uint8_t           RefCounter = 0;     /* number of ref/offset runs */
  #endif

  #ifdef HW_ADJUST_CAP
    Step = 1;            /* start with step #1 */
  #else
    Step = 2;            /* start with step #2 */
  #endif


  /*
   *  measurements
   */

  /* make sure all probes are shorted */
  Flag = ShortCircuit(1);
  if (Flag == 0)              /* aborted */
  {
    Step = 10;                /* skip adjustment */
  }

  while (Step <= 6)      /* loop through steps */
  {
    Flag = 1;            /* reset loop counter */

    #ifdef UI_TEST_PAGEMODE
    /* display step number */
    LCD_Clear();
      #ifdef UI_COLORED_TITLES
      Display_UseTitleColor();          /* use title color */
      #endif
    Display_Char('A');                  /* display: A (for Adjust) */
    Display_Char('0' + Step);           /* display number */
      #ifdef UI_COLORED_TITLES
      Display_UseOldColor();            /* use old color */
      #endif
    Display_Space();
    #endif

    /* repeat each measurement 5 times */
    while (Flag <= 5)
    {
      #ifndef UI_TEST_PAGEMODE
      /* display step number */
      LCD_Clear();
        #ifdef UI_COLORED_TITLES
        Display_UseTitleColor();        /* use title color */
        #endif
      Display_Char('A');                /* display: A (for Adjust) */
      Display_Char('0' + Step);         /* display number */
        #ifdef UI_COLORED_TITLES
        Display_UseOldColor();          /* use old color */
        #endif
      Display_Space();
      #endif

      DisplayFlag = 1;        /* display values by default */

      /* Forget the last component or error. Otherwise the measurements
         might be skipped. */
      Check.Found = COMP_NONE;
      Check.Diodes = 0;


      /*
       *  adjustment steps
       */

      switch (Step)
      {
        #ifdef HW_ADJUST_CAP
        case 1:     /* voltage offsets */
          #ifdef UI_TEST_PAGEMODE
          if (Flag == 1)                     /* first run */
          {
          #endif
          Display_EEString_Space(URef_str);  /* display: Vref */
          Display_EEString(CompOffset_str);  /* display: AComp */
          #ifdef UI_TEST_PAGEMODE
          }
          #endif

          RefCounter += RefCap();            /* use fixed cap */

          Display_NextLine();
          Display_SignedValue(NV.RefOffset, -3, 'V');  /* display offset in mV */
          Display_Space();
          Display_SignedValue(NV.CompOffset, -3, 'V'); /* display offset in mV */

          DisplayFlag = 0;                   /* reset flag */
          break;
        #endif        

        case 2:     /* resistance of probe leads (probes shorted) */
          #ifdef UI_TEST_PAGEMODE
          if (Flag == 1)                     /* first run */
          {
          #endif
          Display_EEString(ROffset_str);          /* display: R0 */
          #ifdef UI_TEST_PAGEMODE
            Display_Space();
            Display_EEString(ProbeComb_str);      /* display: 12 13 23 */
          }
          #endif

          /*
           *  The resistance is for two probes in series and we expect it to be
           *  lower than 1.50 Ohms, i.e. 0.75 Ohms for a single probe.
           */

          for (n = 0; n < 3; n++)            /* probes 1-2, 1-3 and 2-3 */
          {
            UpdateProbes2(PAIR_2(n), PAIR_1(n));
            Val[n] = SmallResistor(0);       /* get R in 0.01 Ohm */

            /* within limit (< 1.5 Ohm) and probes discharged */
            if (Check.Found == COMP_ERROR)
            {
              Val[n] = NO_VALUE;
            }
            else if ((uint16_t)Val[n] < 150)
            {
              #ifdef R_MULTIOFFSET
              RSum[n] += Val[n];             /* add R to probe pair sum */
              #else
              RSum += Val[n];                /* add R to total sum */
              #endif

              RCounter++;                    /* valid measurement */
            }
          }

          break;

        case 3:     /* un-short probes */
          ShortCircuit(0);              /* make sure probes are not shorted */
          Flag = 100;                   /* skip test */
          DisplayFlag = 0;              /* don't display any result */
          break;

        case 4:     /* internal resistance of MCU pin in pull-down mode */
        case 5:     /* internal resistance of MCU pin in pull-up mode */
          #ifdef UI_TEST_PAGEMODE
          if (Flag == 1)                     /* first run */
          #endif
          Display_EEString((Step == 4) ? RiLow_str : RiHigh_str);   /* display: Ri- / Ri+ */

          for (n = 0; n < 3; n++)            /* probes 1, 2 and 3 */
          {
            UpdateProbes(n, n, n);

            if (Step == 4)
            {
              /* Gnd -- RiL -- probe -- Rl -- RiH -- Vcc */
              ADC_PORT = 0;
              R_PORT = Probes.Rl_1;
            }
            else
            {
              /* Gnd -- RiL -- Rl -- probe -- RiH -- Vcc */
              R_PORT = 0;
              ADC_PORT = Probes.Pin_1;
            }

            ADC_DDR = Probes.Pin_1;
            R_DDR = Probes.Rl_1;
            Val[n] = ReadU_5ms(Probes.Ch_1);

            if (Step == 4)
            {
              U_RiL += Val[n];               /* add U across RiL to total sum */
              RiL_Counter++;
            }
            else
            {
              Val[n] = Cfg.Vcc - Val[n];
              U_RiH += Val[n];               /* add U across RiH to total sum */
              RiH_Counter++;
            }
          }

          break;

        case 6:     /* capacitance offset (PCB and probe leads) */
          #ifdef UI_TEST_PAGEMODE
          if (Flag == 1)                     /* first run */
          {
          #endif
          Display_EEString(CapOffset_str);        /* display: C0 */
          #ifdef UI_TEST_PAGEMODE
            Display_Space();
            Display_EEString(ProbeComb_str);      /* display: 12 13 23 */
          }
          #endif

          /*
           *  measure the probe pair capacitance
           *  - take raw capacitance value (no offset considered)
           *  - we expect a value less than 100pF
           */

          for (n = 0; n < 3; n++)            /* probes 1-2, 1-3 and 2-3 */
          {
            MeasureCap(PAIR_2(n), PAIR_1(n), n);  /* measure C */

            /* limit offset to 100pF */
            if (ValidCapZero(&Caps[n]))
            {
              Val[n] = (uint16_t)Caps[n].Raw;     /* get C (in pF) */

              #ifdef CAP_MULTIOFFSET
              CapSum[n] += Val[n];           /* add C to probe pair sum */
              #else
              CapSum += Val[n];              /* add C to total sum */
              #endif

              CapCounter++;                  /* valid measurement */
            }
            else
            {
              Val[n] = NO_VALUE;             /* don't show the previous one */
            }
          }

          break;
      }

      /* reset ports to defaults */
      ADC_DDR = 0;                      /* input mode */
      ADC_PORT = 0;                     /* all pins low */
      R_DDR = 0;                        /* input mode */
      R_PORT = 0;                       /* all pins low */

      /* display values */
      if (DisplayFlag)                  /* display requested */
      {
        /* R0 in 0.01 Ohm, C0 in pF or voltage in mV */
        Exponent = -3;
        Unit = 'V';
        if (Step == 2)
        {
          Exponent = -2;
          Unit = LCD_CHAR_OMEGA;
        }
        if (Step == 6)
        {
          Exponent = -12;
          Unit = 'F';
        }
        ShowProbeValues(Val, (Unit != 'V'), Exponent, Unit);
      }

      /* wait and check test push button */
      if (Flag < 100)                   /* when we don't skip this test */
      {
        /* catch key press or timeout */
        DisplayFlag = TestKey(1000, CHECK_BAT);

        /* short press -> next test / long press -> end selftest */
        if (DisplayFlag > KEY_TIMEOUT)
        {
          Flag = 100;                   /* skip current test anyway */
          if (DisplayFlag == KEY_LONG) Step = 100;  /* also skip selftest */
        } 
      }
 
      Flag++;                           /* next run */
    }

    Step++;                             /* next step */
  }


  /*
   *  calculate values and offsets
   */

  Flag = 0;                   /* reset adjustment counter */

  /* capacitance auto-zero: calculate average value for probe pairs */
  if (CapCounter == 15)
  {
    #ifdef CAP_MULTIOFFSET
    /* separately for each probe pair (in pF) */
    NV.CapZero[0] = CapSum[0] / 5;        /* probes 1-2 */
    NV.CapZero[1] = CapSum[1] / 5;        /* probes 1-3 */
    NV.CapZero[2] = CapSum[2] / 5;        /* probes 2-3 */
    #else
    /* for all probe pairs (in pF) */
    NV.CapZero = CapSum / CapCounter;
    #endif

    Flag++;                   /* adjustment done */
  }

  /* resistance auto-zero: calculate average value for probe pairs */
  if (RCounter == 15)
  { 
    #ifdef R_MULTIOFFSET
    /* separately for each probe pair (in 0.01 Ohms) */
    NV.RZero[0] = RSum[0] / 5;            /* probes 1-2 */
    NV.RZero[1] = RSum[1] / 5;            /* probes 1-3 */
    NV.RZero[2] = RSum[2] / 5;            /* probes 2-3 */
    #else
    /* for all probe pairs (in 0.01 Ohms) */
    NV.RZero = RSum / RCounter;
    #endif

    Flag++;                   /* adjustment done */
  }

  /* RiL & RiH */
  if ((RiL_Counter == 15) && (RiH_Counter == 15))
  {
    /*
     *  Calculate RiL and RiH using the voltage divider equation:
     *  Ri = Rl * (U_Ri / U_Rl)
     *  - scale up by 100, round up/down and scale down by 10
     */

    /* use values multiplied by 3 to increase accuracy */    
    U_RiL /= 5;                         /* average sum of 3 U_RiL */
    U_RiH /= 5;                         /* average sum of 3 U_RiH */
    U_Rl = (Cfg.Vcc * 3) - U_RiL - U_RiH;    /* U_Rl * 3 */

    /* RiL */
    Val0 = ((uint32_t)R_LOW * 100 * U_RiL) / U_Rl;     /* Rl * U_Ri / U_Rl in 0.01 Ohm */
    Val0 += 5;                                         /* for automagic rounding */
    Val0 /= 10;                                        /* scale down to 0.1 Ohm */
    if (Val0 < 250UL)         /* < 25 Ohms */
    {
      NV.RiL = (uint16_t)Val0;
      Flag++;                 /* adjustment done */
    }

    /* RiH */
    Val0 = ((uint32_t)R_LOW * 100 * U_RiH) / U_Rl;     /* Rl * U_Ri / U_Rl in 0.01 Ohm */
    Val0 += 5;                                         /* for automagic rounding */
    Val0 /= 10;                                        /* scale down to 0.1 Ohm */
    if (Val0 < 280UL)         /* < 29 Ohms */
    {
      NV.RiH = (uint16_t)Val0;
      Flag++;                 /* adjustment done */
    }
  }

  #ifdef HW_ADJUST_CAP
  if (RefCounter != 5)        /* we expect 5 successful runs */
  {
    Flag = 0;                 /* signal error */
  }
  #endif

  if (Flag == 4)         /* all adjustments done */
  {
    /* show basic values and offsets */
    ShowAdjustmentValues();

    Flag = 1;            /* signal success */
  }
  else                   /* missing adjustments */
  {
    NV = Previous;       /* don't keep some of the new values */
    Flag = 0;            /* signal error */
  }

  return Flag;
}



/* ************************************************************************
 *   selftest
 * ************************************************************************ */


#ifdef SW_SELFTEST

/*
 *  selftest
 *  - perform measurements on internal voltages and probe resistors
 *  - display results
 *
 *  returns:
 *  - 0 on error
 *  - 1 on success
 */

uint8_t SelfTest(void)
{
  uint8_t           Flag = 0;           /* return value & loop counter */
  uint8_t           Test = 1;           /* test counter */
  uint8_t           DisplayFlag;        /* display flag */
  uint16_t          Val0;               /* voltage/value */
  int16_t           Val[3];             /* voltages/values */
  uint8_t           n;                  /* probe counter */
  uint8_t           Pull, Both;         /* bitmasks of resistors */
  int16_t           Temp;               /* value */

  /* make sure all probes are shorted */
  Flag = ShortCircuit(1);
  if (Flag == 0)              /* aborted */
  {
    Test = 10;                /* skip selftest */
  }

  /* loop through all tests */
  while (Test <= 6)
  {
    Flag = 1;                 /* reset loop counter */

    #ifdef UI_TEST_PAGEMODE
    /* display test number */
    LCD_Clear();
      #ifdef UI_COLORED_TITLES
      Display_UseTitleColor();          /* use title color */
      #endif
    Display_Char('T');                  /* display: T */
    Display_Char('0' + Test);           /* display test number */
      #ifdef UI_COLORED_TITLES
      Display_UseOldColor();            /* use old color */
      #endif
    Display_Space();
    #endif

    /* repeat each test 5 times */
    while (Flag <= 5)
    {
      #ifndef UI_TEST_PAGEMODE
      /* display test number */
      LCD_Clear();
        #ifdef UI_COLORED_TITLES
        Display_UseTitleColor();        /* use title color */
        #endif
      Display_Char('T');                /* display: T */
      Display_Char('0' + Test);         /* display test number */
        #ifdef UI_COLORED_TITLES
        Display_UseOldColor();          /* use old color */
        #endif
      Display_Space();
      #endif

      DisplayFlag = 1;                  /* display values by default */

      /*
       *  tests
       */

      switch (Test)
      {
        case 1:     /* reference voltage */
          Val0 = ReadU(ADC_CHAN_BANDGAP);    /* dummy read for bandgap stabilization */
          Val0 = ReadU(ADC_CHAN_BANDGAP);    /* read bandgap reference voltage */ 

          #ifdef UI_TEST_PAGEMODE
          if (Flag == 1)                     /* first run */
          #endif
          Display_EEString(URef_str);        /* display: Vref */

          Display_NextLine();
          Display_Value(Val0, -3, 'V');      /* display voltage in mV */

          DisplayFlag = 0;                   /* reset flag */
          break;

        case 2:     /* compare Rl resistors (probes still shorted) */
        case 3:     /* compare Rh resistors (probes still shorted) */
          /*
           *  set up a voltage divider using two Rl or Rh and get the offset
           *  by subtracting the theoretical voltage of the voltage divider
           */

          if (Test == 2)
          {
            Temp = ((int32_t)Cfg.Vcc * (R_MCU_LOW/10 + R_LOW)) / (R_MCU_LOW/10 + R_LOW + R_LOW + R_MCU_HIGH/10);
          }
          else                          /* ignore RiL and RiH */
          {
            Temp = Cfg.Vcc / 2;
          }

          #ifdef UI_TEST_PAGEMODE
          if (Flag == 1)                     /* first run */
          {
            Display_EEString_Space((Test == 2) ? Rl_str : Rh_str);   /* display: +Rl- / +Rh- */
            Display_EEString(ProbeComb_str);      /* display: 12 13 23 */
          }
          #else
          if (Test == 2) Display_Value(R_LOW, 0, LCD_CHAR_OMEGA);
          else Display_Value(R_HIGH / 1000, 3, LCD_CHAR_OMEGA);
          #endif

          for (n = 0; n < 3; n++)       /* probes 1-2, 1-3 and 2-3 */
          {
            /* third probe: Gnd -- R -- probe-2 -- probe-1 -- R -- Vcc */
            UpdateProbes2(PAIR_1(n), PAIR_2(n));

            Pull = Probes.Rl_1;
            Both = Pull | Probes.Rl_2;
            if (Test == 3)
            {
              Pull = Probes.Rh_1;
              Both = Pull | Probes.Rh_2;
            }
            R_PORT = Pull;
            R_DDR = Both;
            Val[n] = ReadU_20ms(Probes.Ch_3) - Temp;
          }

          break;

        case 4:     /* un-short probes */
          ShortCircuit(0);         /* make sure probes are not shorted */
          Flag = 100;              /* skip test */
          DisplayFlag = 0;         /* don't display any result */
          break;

        case 5:     /* leakage check: probes pulled down, expected near zero */
        case 6:     /* leakage check: probes pulled up, expected near Vcc */
          #ifdef UI_TEST_PAGEMODE
          if (Flag == 1)                     /* first run */
          #endif
          Display_EEString((Test == 5) ? RhLow_str : RhHigh_str);   /* display: Rh- / Rh+ */

          for (n = 0; n < 3; n++)       /* probes 1, 2 and 3 */
          {
            /* Gnd or Vcc -- Rh -- probe */
            UpdateProbes(n, n, n);
            R_PORT = (Test == 5) ? 0 : Probes.Rh_1;
            R_DDR = Probes.Rh_1;
            Val[n] = ReadU_20ms(Probes.Ch_1);
          }

          break;
      }

      /* reset ports to defaults */
      R_DDR = 0;                             /* input mode */
      R_PORT = 0;                            /* all pins low */

      /* display voltages/values of all probes */
      if (DisplayFlag)                       /* display requested */
      {
        /* pairs of probes in T2 and T3, single probes in T5 and T6 */
        ShowProbeValues(Val, (Test < 4), -3, 'V');
      }

      /* wait and check test push button */
      if (Flag < 100)                   /* when we don't skip this test */
      {
        /* catch key press or timeout */
        DisplayFlag = TestKey(1000, CHECK_BAT);

        /* short press -> next test / long press -> end selftest */
        if (DisplayFlag > KEY_TIMEOUT)
        {
          Flag = 100;                   /* skip current test anyway */
          if (DisplayFlag == KEY_LONG) Test = 100;  /* also skip selftest */
        } 
      }
 
      Flag++;                      /* next run */
    }

    Test++;                             /* next one */
  }

  Flag = 1;         /* signal success */
  return Flag;
} 

#endif



/* ************************************************************************
 *   clean-up of local constants
 * ************************************************************************ */


/* source management */
#undef ADJUST_C



/* ************************************************************************
 *   EOF
 * ************************************************************************ */
