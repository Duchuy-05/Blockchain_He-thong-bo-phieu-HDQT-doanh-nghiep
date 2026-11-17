// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/governance/utils/IVotes.sol";
contract BoardVoting is AccessControl, Pausable {
    bytes32 public constant SECRETARY_ROLE = keccak256("SECRETARY_ROLE");
    IVotes public immutable token;
    enum State {
        Pending,
        Active,
        QuorumNotReached,
        Passed,
        Rejected,
        Canceled
    }
    struct Proposal {
        string title;
        string description;
        uint48 snapshotBlock;
        uint64 startTime;
        uint64 endTime;
        uint256 forVotes;
        uint256 againstVotes;
        uint256 abstainVotes;
        uint256 quorumVotes;
        bool exists;
        bool canceled;
    }
    mapping(uint256 => Proposal) public proposals;
    mapping(uint256 => mapping(address => bool)) public hasVoted;
    uint256 public proposalCount;
    mapping(uint256 => uint8) public proposalQuorumPercent;
    mapping(uint256 => uint8) public electionQuorumPercent;
    event ProposalCreated(uint256 indexed id);
    event VoteCast(
        uint256 indexed id,
        address indexed voter,
        uint8 choice,
        uint256 weight
    );
    event ProposalCanceled(uint256 indexed id, string reason);
    constructor(address token_, address admin) {
        require(token_ != address(0));
        token = IVotes(token_);
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(SECRETARY_ROLE, admin);
    }
    function createProposal(
        string memory title,
        string memory description,
        uint48 snapshot,
        uint64 start,
        uint64 end,
        uint8 quorum
    ) external onlyRole(SECRETARY_ROLE) whenNotPaused returns (uint256 id) {
        require(
            bytes(title).length > 0 &&
                snapshot < block.number &&
                start > block.timestamp &&
                end > start &&
                quorum > 0 &&
                quorum <= 100,
            "Invalid proposal"
        );
        uint256 supply = token.getPastTotalSupply(snapshot);
        require(supply > 0, "Empty supply");
        id = ++proposalCount;
        proposalQuorumPercent[id] = quorum;
        proposals[id] = Proposal(
            title,
            description,
            snapshot,
            start,
            end,
            0,
            0,
            0,
            (supply * quorum + 99) / 100,
            true,
            false
        );
        emit ProposalCreated(id);
    }
    function state(uint256 id) public view returns (State) {
        Proposal storage p = proposals[id];
        require(p.exists, "Unknown proposal");
        if (p.canceled) return State.Canceled;
        if (block.timestamp < p.startTime) return State.Pending;
        if (block.timestamp < p.endTime) return State.Active;
        if (p.forVotes + p.againstVotes + p.abstainVotes < p.quorumVotes)
            return State.QuorumNotReached;
        return p.forVotes > p.againstVotes ? State.Passed : State.Rejected;
    }
    function vote(uint256 id, uint8 choice) external whenNotPaused {
        require(
            state(id) == State.Active &&
                choice < 3 &&
                !hasVoted[id][msg.sender],
            "Invalid vote"
        );
        Proposal storage p = proposals[id];
        uint256 weight = token.getPastVotes(msg.sender, p.snapshotBlock);
        require(weight > 0, "No voting power");
        hasVoted[id][msg.sender] = true;
        if (choice == 0) p.againstVotes += weight;
        else if (choice == 1) p.forVotes += weight;
        else p.abstainVotes += weight;
        emit VoteCast(id, msg.sender, choice, weight);
    }
    function cancelProposal(uint256 id, string memory reason) external {
        Proposal storage p = proposals[id];
        require(
            p.exists &&
                !p.canceled &&
                block.timestamp < p.endTime &&
                bytes(reason).length > 0,
            "Invalid cancellation"
        );
        require(
            hasRole(DEFAULT_ADMIN_ROLE, msg.sender) ||
                (hasRole(SECRETARY_ROLE, msg.sender) &&
                    block.timestamp < p.startTime),
            "Unauthorized"
        );
        p.canceled = true;
        emit ProposalCanceled(id, reason);
    }
    function pause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _pause();
    }
    function unpause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _unpause();
    }

    event ProposalUpdated(uint256 indexed id);
    function updateProposal(
        uint256 id,
        string memory title,
        string memory description,
        uint64 start,
        uint64 end,
        uint8 quorum
    ) external onlyRole(SECRETARY_ROLE) whenNotPaused {
        Proposal storage p = proposals[id];
        require(
            p.exists && !p.canceled && block.timestamp < p.startTime,
            "Not editable"
        );
        require(
            bytes(title).length > 0 &&
                start > block.timestamp &&
                end > start &&
                quorum > 0 &&
                quorum <= 100,
            "Invalid proposal"
        );
        p.title = title;
        p.description = description;
        p.startTime = start;
        p.endTime = end;
        p.quorumVotes =
            (token.getPastTotalSupply(p.snapshotBlock) * quorum + 99) / 100;
        proposalQuorumPercent[id] = quorum;
        emit ProposalUpdated(id);
    }
    struct Election {
        string title;
        string description;
        uint48 snapshotBlock;
        uint64 startTime;
        uint64 endTime;
        uint16 seatCount;
        uint256 quorumVotes;
        uint256 participation;
        bool exists;
        bool canceled;
    }
    struct Candidate {
        string name;
        uint256 votes;
    }
    mapping(uint256 => Election) private elections;
    mapping(uint256 => Candidate[]) private candidates;
    mapping(uint256 => mapping(address => bool)) public hasVotedElection;
    mapping(uint256 => mapping(address => uint16[])) private selections;
    uint256 public electionCount;
    event ElectionCreated(uint256 indexed id);
    event ElectionUpdated(uint256 indexed id);
    event ElectionCanceled(uint256 indexed id, string reason);
    event ElectionVoteCast(
        uint256 indexed id,
        address indexed voter,
        uint16[] choices,
        uint256 weight
    );
    function _validElection(
        string memory title,
        string[] memory names,
        uint16 seats,
        uint64 start,
        uint64 end,
        uint8 quorum
    ) private view {
        require(
            bytes(title).length > 0 &&
                names.length > 0 &&
                names.length <= 100 &&
                seats > 0 &&
                seats <= names.length,
            "Invalid candidates"
        );
        require(
            start > block.timestamp &&
                end > start &&
                quorum > 0 &&
                quorum <= 100,
            "Invalid schedule"
        );
        for (uint i = 0; i < names.length; i++)
            require(bytes(names[i]).length > 0, "Empty candidate");
    }
    function createElection(
        string memory title,
        string memory description,
        string[] memory names,
        uint16 seats,
        uint48 snapshot,
        uint64 start,
        uint64 end,
        uint8 quorum
    ) external onlyRole(SECRETARY_ROLE) whenNotPaused returns (uint256 id) {
        _validElection(title, names, seats, start, end, quorum);
        require(snapshot < block.number, "Invalid snapshot");
        uint256 supply = token.getPastTotalSupply(snapshot);
        require(supply > 0, "Empty supply");
        id = ++electionCount;
        electionQuorumPercent[id] = quorum;
        elections[id] = Election(
            title,
            description,
            snapshot,
            start,
            end,
            seats,
            (supply * quorum + 99) / 100,
            0,
            true,
            false
        );
        for (uint i = 0; i < names.length; i++)
            candidates[id].push(Candidate(names[i], 0));
        emit ElectionCreated(id);
    }
    function getElection(uint256 id) public view returns (Election memory) {
        require(elections[id].exists, "Unknown election");
        return elections[id];
    }
    function getCandidates(
        uint256 id
    ) external view returns (Candidate[] memory) {
        require(elections[id].exists, "Unknown election");
        return candidates[id];
    }
    function getSelections(
        uint256 id,
        address voter
    ) external view returns (uint16[] memory) {
        return selections[id][voter];
    }
    function updateElection(
        uint256 id,
        string memory title,
        string memory description,
        string[] memory names,
        uint16 seats,
        uint64 start,
        uint64 end,
        uint8 quorum
    ) external onlyRole(SECRETARY_ROLE) whenNotPaused {
        Election storage e = elections[id];
        require(
            e.exists && !e.canceled && block.timestamp < e.startTime,
            "Not editable"
        );
        _validElection(title, names, seats, start, end, quorum);
        e.title = title;
        e.description = description;
        e.startTime = start;
        e.endTime = end;
        e.seatCount = seats;
        e.quorumVotes =
            (token.getPastTotalSupply(e.snapshotBlock) * quorum + 99) / 100;
        electionQuorumPercent[id] = quorum;
        delete candidates[id];
        for (uint i = 0; i < names.length; i++)
            candidates[id].push(Candidate(names[i], 0));
        emit ElectionUpdated(id);
    }
    function cancelElection(uint256 id, string memory reason) external {
        Election storage e = elections[id];
        require(
            e.exists &&
                !e.canceled &&
                block.timestamp < e.endTime &&
                bytes(reason).length > 0,
            "Invalid cancellation"
        );
        require(
            hasRole(DEFAULT_ADMIN_ROLE, msg.sender) ||
                (hasRole(SECRETARY_ROLE, msg.sender) &&
                    block.timestamp < e.startTime),
            "Unauthorized"
        );
        e.canceled = true;
        emit ElectionCanceled(id, reason);
    }
    function voteElection(
        uint256 id,
        uint16[] memory choices
    ) external whenNotPaused {
        Election storage e = elections[id];
        require(
            e.exists &&
                !e.canceled &&
                block.timestamp >= e.startTime &&
                block.timestamp < e.endTime &&
                !hasVotedElection[id][msg.sender],
            "Invalid vote"
        );
        require(
            choices.length > 0 && choices.length <= e.seatCount,
            "Invalid choices"
        );
        uint256 weight = token.getPastVotes(msg.sender, e.snapshotBlock);
        require(weight > 0, "No voting power");
        for (uint i = 0; i < choices.length; i++) {
            require(choices[i] < candidates[id].length, "Invalid candidate");
            for (uint j = 0; j < i; j++)
                require(choices[i] != choices[j], "Duplicate candidate");
            candidates[id][choices[i]].votes += weight;
        }
        hasVotedElection[id][msg.sender] = true;
        e.participation += weight;
        selections[id][msg.sender] = choices;
        emit ElectionVoteCast(id, msg.sender, choices, weight);
    }
    function _ranking(uint256 id) private view returns (uint16[] memory order) {
        Candidate[] storage c = candidates[id];
        order = new uint16[](c.length);
        for (uint16 i = 0; i < c.length; i++) order[i] = i;
        for (uint i = 1; i < order.length; i++) {
            uint16 key = order[i];
            uint j = i;
            while (j > 0 && c[order[j - 1]].votes < c[key].votes) {
                order[j] = order[j - 1];
                j--;
            }
            order[j] = key;
        }
    }
    // 0 Pending, 1 Active, 2 QuorumNotReached, 3 Passed, 5 Canceled, 6 TieNeedsResolution.
    function electionState(uint256 id) public view returns (uint8) {
        Election storage e = elections[id];
        require(e.exists, "Unknown election");
        if (e.canceled) return 5;
        if (block.timestamp < e.startTime) return 0;
        if (block.timestamp < e.endTime) return 1;
        if (e.participation < e.quorumVotes) return 2;
        uint16[] memory rank = _ranking(id);
        if (
            e.seatCount < rank.length &&
            candidates[id][rank[e.seatCount - 1]].votes ==
                candidates[id][rank[e.seatCount]].votes
        ) return 6;
        return 3;
    }
    function getWinners(
        uint256 id
    ) external view returns (uint16[] memory winners) {
        if (electionState(id) != 3) return new uint16[](0);
        uint16[] memory rank = _ranking(id);
        winners = new uint16[](elections[id].seatCount);
        for (uint i = 0; i < winners.length; i++) winners[i] = rank[i];
    }
}
