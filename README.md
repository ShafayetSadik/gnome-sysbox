# Sysbox for GNOME

A tiny GNOME Shell extension: a small square in the top bar. Click it and power, CPU and RAM slide out to the left. Click again to hide.

```
35.3W  CPU  12%  RAM 5.1/14.9G ■
```

- Reads `/proc/stat`, `/proc/meminfo` and `/sys/class/power_supply/BAT0` directly. No subprocesses, no dependencies.
- Updates every 2 s only while expanded. Collapsed, it does nothing.
- Wattage is the battery's power reading: charge rate when plugged in, system draw when on battery.

## Requirements

- GNOME Shell 50

## Install

```sh
git clone https://github.com/ShafayetSadik/gnome-sysbox.git \
  ~/.local/share/gnome-shell/extensions/sysbox@sowad
```

Log out and back in (required on Wayland), then:

```sh
gnome-extensions enable sysbox@sowad
```
