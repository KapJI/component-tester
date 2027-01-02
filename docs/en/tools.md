---
icon: lucide/wrench
---

# Other tools

The menu also has a [signal generator](#pwm-signal), a [decoder for remote controls](#remote-control) and a [test for optocouplers](#optocoupler). To start one:

1. Take all parts out of the socket. If the tester shows "Remove Short Circuit!", something still connects the pins.
2. Press TEST twice quickly on the result screen to open the menu.
3. Press TEST briefly until the item is marked with `*`, and then hold it for about 0.3 seconds.

**The tester doesn't turn itself off after 60 seconds while one of these tools runs.** It still does if the battery is below 6.4 V, except in the IR detector once it has found the module. Go back to the menu when you've finished.

Connect only what is described here. A voltage from outside can destroy the tester.

## PWM signal

**PWM** switches a pin between 0 and 5 V. The frequency stays the same and you choose how much of the time the signal is on. This dims an LED, for example, or gives a circuit a test signal.

| Holes | What to connect |
| --- | --- |
| **1** and **3** | Ground of your circuit |
| **2** | Signal. A resistor of 680 Ω in the tester limits the current to about 7 mA |

1. Start **PWM** and select a frequency from 100 Hz to 25 kHz: press TEST briefly for the next one and hold it to select.
2. The tester shows `1:- 2:s 3:-` for five seconds, with `-` for ground and `s` for the signal. A brief press skips this.
3. The signal starts at 50 %. Each brief press adds 5 %, and holding TEST takes 5 % away.
4. Press TEST twice quickly to go back to the menu.

![PWM screen: 1000 hertz, 50 percent](images/lcd/pwm.png)

To try it, put the longer lead of an LED into 2 and the shorter one into 1. The LED gets brighter with each brief press. If it stays dark, turn it round.

The output is too weak for motors, relays and LED strips. They need a transistor and their own supply.

## Remote control

**IR detector** shows which code a remote control sends, so you can check if the remote control and its buttons work. It needs an infrared receiver module with three leads, such as a TSOP38238. A plain photodiode or infrared LED doesn't work.

| Hole | Lead of the receiver module |
| --- | --- |
| **1** | Ground (GND) |
| **2** | Supply (VS), 5 V through 680 Ω |
| **3** | Output (OUT) |

The order of the leads depends on the module, so look it up in its data sheet. A TSOP38238 has OUT, GND and VS, so it needs wires to get to the right holes. Use a module that also works with 3 V, because the resistor lowers the voltage a little.

The TSOP38238 is made for signals with a carrier frequency of 38 kHz. It also receives remote controls with a nearby frequency, such as 36 or 40 kHz, but only from a shorter distance.

1. Start **IR detector** with an empty socket. It shows `1:- 2:+ 3:d` for ground, supply and data.
2. Connect the module. When the tester finds it, this line disappears.
3. Point the remote control at the module and press a button briefly.
4. Press TEST once to go back to the menu.

![IR detector screen: NEC 04:08 and below it NEC R](images/lcd/ir.png)

A line with a protocol name and numbers means the remote responded to the button press. Before copying a code, press the button several times and check that the first new line is the same each time.

Each button has its own code, but you don't need to understand it to check if the buttons work. If the other buttons work and one changes nothing on the screen, press it a few more times. Wait about half a second between presses. If there's still no new line and no new `?`, the button is probably faulty.

Look only at the first new line after you press a button. While you hold it, the remote control repeats the code, and the tester often starts to listen in the middle of a repeat. Then it adds lines with only numbers, such as `3:21-44`, or with a `?`. With Sharp, even a wrong button code can follow, such as `Sharp 01:e9` after `Sharp 01:16`. These lines don't mean that something is wrong. `NEC R` means that a button is still held down.

| What you see | What it means |
| --- | --- |
| The line `1:- 2:+ 3:d` stays | The tester doesn't find the module. Check its leads and the wires |
| A name with `?`, such as `Sams ?` | The signal was damaged, or the tester doesn't know this variant of the protocol. Go closer and try again. If the `?` stays, the remote control sends a signal, but the tester can't decode it |
| Only a `?`, over the first letter of the title (`?R detector`) or after the last code (`Sharp 01:16?`) | The tester couldn't decode a signal that looks like Sharp. This can also happen while you hold a button of another remote control. The `?` says nothing about the code before it. Go closer and press the button briefly. If only another `?` appears, the remote control sends a signal, but the tester can't decode it |
| Only numbers right after you press a button, such as `35:121-59` | The signal was damaged, or the tester doesn't know the protocol. Go closer and try again. If you still get only numbers, the remote control sends a signal, but the tester can't decode it |
| Nothing | Try fresh batteries and another remote control. Some remote controls use radio instead of infrared |

### What the codes mean

You need the values only to compare remote controls or to copy a button to another device, such as a programmable remote control or a microcontroller with an infrared LED. The name at the start is the protocol, which isn't always the brand.

The values after the name are hexadecimal, with the digits `0` to `9` and `a` to `f`. Only the number of bits for Sony and the numbers in lines without a name are decimal.

| Protocol | Example | Values, in this order |
| --- | --- | --- |
| JVC | `JVC 03:17` | Address of the device, button |
| Kaseikyo | `Kas 2002:0-01:3d` | Manufacturer, system, device, button |
| Matsushita (Panasonic) | `Mat-6 12:2a` | Address, button. The `6` means that both have 6 bits, so neither is higher than `3f` |
| Motorola | `Mot 1a5` | Button only, with three digits. There is no address |
| NEC | `NEC 04:08` | Address, button. The address can also have four digits, as in `NEC 1234:08` |
| Proton | `Prot 15:2c` | Address, button |
| RC-5 | `RC-5 05:35` | Address up to `1f`, button up to `3f`. Buttons with a higher code (RC-5X) show only numbers, such as `17:35-17` |
| RC-6 | `RC-6 04:0c` | Address, button. This is the basic variant, mode 0. Variants with a longer code show `RC-6 ?` |
| Samsung | `Sams 07:02` | Address, button |
| Sharp | `Sharp 01:16` | Address, button. If the tester can't decode the signal, it shows only a `?` without the name |
| Sony | `SIRC12 15:01` | **Button first**, then the address. `SIRC15` has the same order. In `SIRC20 15:1a:2b`, 8 bits of extended data follow, here `2b`. 12, 15 and 20 are the number of bits |

To copy a button, first make sure that its code is the same each time, as described above. Some protocols also send bits for detecting errors, but the tester doesn't check them, so a damaged signal can show a wrong code without a `?`. Then choose the same protocol on the other device, for Sony also the same number of bits, and enter each value where the device asks for it. The button is often called the command there, and hexadecimal numbers often start with `0x`: `NEC 04:08` is address `0x04` and command `0x08`.

Some libraries combine several of the values into one address. In [Arduino-IRremote](https://github.com/Arduino-IRremote/Arduino-IRremote), the address for Kaseikyo is the device × 16 + the system, and for `SIRC20` the extended data × 32 + the address. For the examples in the table, that's `0x010` and `0x57a`.

The tester doesn't show the bits for detecting errors, or the bit that changes with each press for RC-5 and RC-6. The other device normally adds them itself. If the copied button doesn't work, the remote control may use a variant with more data than the tester shows.

If the tester doesn't know the protocol, it shows three numbers. In `35:121-59`, it counted 35 pulses and pauses. The first pulse took 121 steps of 50 µs, about 6 ms, and the first pause 59 steps, about 3 ms. If the first number is the same for all buttons, the code is most likely in the length of the pulses or pauses. If it changes from button to button, that points to bi-phase modulation (Manchester coding), which RC-5 and RC-6 use too. The count stops at 100, so it doesn't help with longer codes.

## Optocoupler

**Opto Coupler** tests optocouplers with a transistor or triac at the output. An optocoupler has an LED on one side that switches the other side with its light.

It has four connections but the tester only three pins, so you need three wires, for example with a breadboard. Connect the cathode of the LED with the emitter. This is a Sharp PC817, and others with the same four pins are connected in the same way. The letter on its case is the grade, for example A for a CTR of 80 to 160 % at 5 mA ([data sheet](https://media.digikey.com/pdf/Data%20Sheets/Sharp%20PDFs/PC817X%20Series.pdf#page=5)).

![Wiring: pin 1 of the optocoupler, the anode of the LED, to hole 1. Pins 2 and 3, the cathode and the emitter, together to hole 2. Pin 4, the collector, to hole 3](images/optocoupler.svg)

The dot on the case marks pin 1. Others have their pins in a different order, so check the data sheet. For one with a triac, connect the cathode with one of the two output pins. You can swap the three holes, because the tester finds out which wire is which.

1. Start **Opto Coupler**. The tester shows "Start".
2. Connect the wires and press TEST briefly. Press it again for the next part.
3. Press TEST twice quickly to go back to the menu.

![Opto Coupler screen: BJT, CTR 90 percent, If 5173 microamperes, t_on 3.5 microseconds, t_off 18.3 microseconds, Vf 1184 millivolts](images/lcd/optocoupler.png)

| Label | Meaning |
| --- | --- |
| BJT or Triac | Type of the output. A triac shows only Vf below it |
| CTR | Current transfer ratio: the current of the output as a percentage of the current through the LED |
| If | Current through the LED while the CTR was measured |
| t_on, t_off | Time until the output switches on and off, up to about 0.2 ms. The tester doesn't show a longer time, and without t_on it doesn't show t_off either. With a CTR below about 80 %, both are missing |
| Vf | Forward voltage of the LED |

The CTR depends on the current through the LED. Up to about 90 %, the tester measures it with about 5 mA like many data sheets, so you can compare the values. With a higher CTR, it reduces the current to protect its pins, for example to 1.7 mA for 130 %. There, the CTR is usually lower than at 5 mA. Then compare it with a known-good optocoupler of the same type, or use the curve in the data sheet for the shown If.

A solid-state relay with MOSFETs is shown as BJT. A CTR means nothing for it, and the tester usually leaves out CTR and If.

"None" means that the tester found no LED or that the output didn't switch. Check the wiring first, above all the connection between cathode and emitter. If a known-good optocoupler of the same type works with the same wires, the one you're testing is probably faulty. The tester also shows "None" for good parts with two LEDs in opposite directions, with a logic output, or that need more than about 5 mA.

---

This page is based on the firmware's source code and on the chapter "Operation" of the [ComponentTester 1.57m manual](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/ctester-1.57m.pdf) by Markus Reschke. The screens and the example codes come from the simulator.
