%% LOCAL STAND-IN, NOT THE OFFICIAL CLASS. It exists only so the draft compiles on
%% a machine without the AAMAS 2027 kit. The official aamas.cls is acmart plus the
%% IFAAMAS copyright mode; put the kit's aamas.cls and by.png next to main.tex and
%% they are found before this folder (latexmkrc puts this folder last).
\NeedsTeXFormat{LaTeX2e}
\ProvidesClass{aamas}[2027/01/01 local stand-in for the AAMAS 2027 class]
\DeclareOption*{\PassOptionsToClass{\CurrentOption}{acmart}}
\ProcessOptions\relax
\LoadClass{acmart}
% acmart has no 'ifaamas' copyright mode; the nearest one prints the same box.
\let\aamas@setcopyright\setcopyright
\def\setcopyright#1{\def\aamas@tmp{#1}\def\aamas@if{ifaamas}%
  \ifx\aamas@tmp\aamas@if\aamas@setcopyright{rightsretained}\else\aamas@setcopyright{#1}\fi}
% The official class prints the track in the header and subtitle.
\newcommand\submissionType[1]{\subtitle{#1}}
% The AAMAS \acmConference takes the proceedings editors as a fifth argument.
\renewcommand\acmConference[5][]{%
  \gdef\acmConference@shortname{#1}\gdef\acmConference@name{#2}%
  \gdef\acmConference@date{#3}\gdef\acmConference@venue{#4}\gdef\aamas@editors{#5}%
  \ifx\acmConference@shortname\@empty\gdef\acmConference@shortname{#2}\fi
  \global\@ACM@journal@bibstripfalse}
